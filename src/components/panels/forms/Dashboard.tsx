import React, { useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card';
import { Input } from '../../ui/input';
import { Button } from '../../ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover';
import { Calendar } from '../../ui/calendar';
import { ChartContainer } from '../../ui/chart';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { X, CalendarIcon } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import type { DashboardResponse } from '../../../api/config/Dashboardapi';
import type L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DASHBOARD_FILTERS, DASHBOARD_CHARTS, TOOLTIPS, CHART_LABELS, FEATURE_LABELS, STORAGE_KEYS, GEOCODER, FALLBACK_CHART } from '../../../constants/strings';

function formatDateRange(range: DateRange | undefined): string {
  if (!range?.from) return DASHBOARD_FILTERS.DATE_RANGE_FORMAT;
  const from = range.from.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' });
  const to = range.to
    ? range.to.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })
    : from;
  return `${from} - ${to}`;
}

// White background for all KPI cards
const CARD_BG = '#ffffff';

// Fallback bar chart data (API does not provide time-series)
const BAR_DATA = [
  { name: FALLBACK_CHART.DAY_1, value: 120 },
  { name: FALLBACK_CHART.DAY_2, value: 80 },
  { name: FALLBACK_CHART.DAY_3, value: 160 },
  { name: FALLBACK_CHART.DAY_4, value: 90 },
  { name: FALLBACK_CHART.DAY_5, value: 140 },
  { name: FALLBACK_CHART.DAY_6, value: 110 },
  { name: FALLBACK_CHART.DAY_7, value: 70 },
];

function formatStat(value: number | null | undefined): string {
  if (value == null) return '—';
  return String(value);
}

export interface DashboardProps {
  data: DashboardResponse | null;
  error: string | null;
  loaded: boolean;
  onSearch: (query: { ward?: string; fromDate?: string; toDate?: string }) => void;
  searching?: boolean;
}

function toYmd(d: Date | undefined): string | undefined {
  if (!d) return undefined;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function Dashboard({ data, error, loaded, onSearch, searching }: DashboardProps) {
  const storedUiLabels = (() => {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem('gis_ui_labels');
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as Record<string, string>;
      return parsed ?? {};
    } catch {
      return {};
    }
  })();
  const t = (key: string, fallback: string) => storedUiLabels[key] || fallback;
  const [circle, setCircle] = useState('');
  const [ward, setWard] = useState('');
  const [colony, setColony] = useState('');
  const [locateMsg, setLocateMsg] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEYS.DASHBOARD_QUERY);
        if (stored) {
          const parsed = JSON.parse(stored) as { fromDate?: string; toDate?: string };
          const from = parsed.fromDate ? new Date(parsed.fromDate) : undefined;
          const to = parsed.toDate ? new Date(parsed.toDate) : from;
          if (from) {
            return { from, to };
          }
        }
      } catch {
        // ignore parse errors and fall back to default range
      }
    }
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 6);
    return { from: start, to: end };
  });
  const mapRef = useRef<L.Map | null>(null);

  const contentOpacity = loaded ? 'opacity-100' : 'opacity-0';
  const contentTransition = 'transition-all duration-500 ease-out';

  // New backend shape
  const parcel = data?.parcels;
  const building = data?.buldings;
  const portion = data?.portions;
  const user = data?.userStats;

  // Old bar chart: date-wise parcelsCreated
  const dateWise = data?.dateWiseData ?? [];
  const parcelsBarData =
    dateWise.length > 0
      ? dateWise.map((d) => ({
          name: d.date,
          value: d.parcelsCreated ?? 0,
        }))
      : BAR_DATA;

  const maxParcelsBarValue = parcelsBarData.reduce((max, item) => {
    const v = typeof item.value === 'number' ? item.value : 0;
    return v > max ? v : max;
  }, 0);
  const yMaxParcels =
    maxParcelsBarValue > 0 ? Math.max(10, maxParcelsBarValue + Math.round(maxParcelsBarValue * 0.1)) : 200;

  // New bar chart: ward-wise counts
  const wardWise = data?.wardWiseCounts ?? [];
  const wardBarData =
    wardWise.length > 0
      ? wardWise.map((w) => ({
          name: w.ward,
          parcels: w.parcels ?? 0,
          buildings: w.buldings ?? 0,
          portions: w.portions ?? 0,
          total: w.total ?? 0,
        }))
      : [];

  const maxWardBarValue = wardBarData.reduce((max, item) => {
    const values: number[] = [];
    if (typeof (item as any).parcels === 'number') values.push((item as any).parcels);
    if (typeof (item as any).buildings === 'number') values.push((item as any).buildings);
    if (typeof (item as any).portions === 'number') values.push((item as any).portions);
    if (typeof (item as any).total === 'number') values.push((item as any).total);
    const localMax = values.length ? Math.max(...values) : 0;
    return localMax > max ? localMax : max;
  }, 0);
  const yMaxWard =
    maxWardBarValue > 0 ? Math.max(10, maxWardBarValue + Math.round(maxWardBarValue * 0.1)) : yMaxParcels;

  const [selectedWardMetric, setSelectedWardMetric] = useState<'parcels' | 'buildings' | 'portions'>('parcels');

  const wardMetricConfig: Record<
    'parcels' | 'buildings' | 'portions',
    { label: string; color: string }
  > = {
    parcels: { label: t('DASHBOARD_CHARTS_PARCELS', CHART_LABELS.PARCELS), color: '#3b82f6' },
    buildings: { label: t('DASHBOARD_CHARTS_BUILDINGS', CHART_LABELS.BUILDINGS), color: '#22c55e' },
    portions: { label: t('DASHBOARD_CHARTS_PORTIONS', CHART_LABELS.PORTIONS), color: '#ef4444' },
  };

  const handleClearFilters = () => {
    setCircle('');
    setWard('');
    setColony('');

    // Present day only
    const today = new Date();
    const todayRange: DateRange = { from: today, to: today };
    setDateRange(todayRange);
    setLocateMsg(null);

    onSearch({
      ward: undefined,
      fromDate: toYmd(today),
      toDate: toYmd(today),
    });
  };

  // Local lookup table (fill this later from your APIs).
  // Keys should be lowercase (we normalize input).
  const localLocations = useMemo(() => {
    type Loc = { center: [number, number]; zoom?: number; bounds?: [[number, number], [number, number]] };
    const m: Record<string, Loc> = {
      // Example placeholders (safe defaults). Replace with real ward/circle extents later.
      'port blair': { center: [11.6234, 92.7265], zoom: 12 },
      'andaman': { center: [11.7401, 92.6586], zoom: 10 },
    };
    return m;
  }, []);

  const normalizeKey = (value: string) => value.trim().toLowerCase();

  const locateOnMap = async () => {
    const map = mapRef.current;
    if (!map) return;

    const raw = ward || circle;
    const key = normalizeKey(raw);
    setLocateMsg(null);

    if (!key) {
      setLocateMsg(DASHBOARD_FILTERS.ENTER_CIRCLE_WARD);
      return;
    }

    // 1) Local lookup (preferred when you connect your backend).
    const local = localLocations[key];
    if (local) {
      if (local.bounds) {
        map.fitBounds(local.bounds, { padding: [24, 24] });
      } else {
        map.flyTo(local.center, local.zoom ?? 13, { duration: 0.8 });
      }
      setLocateMsg(`${DASHBOARD_FILTERS.LOCATED} ${raw}`);
      return;
    }

    // 2) Temporary geocode fallback (so you can test now).
    // Later you can remove this and call your own ward/circle APIs.
    try {
      setIsLocating(true);
      const query = encodeURIComponent(`${raw}${GEOCODER.CITY_SUFFIX}`);
      const url = `${GEOCODER.NOMINATIM_URL}?format=json&limit=1&q=${query}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: { accept: 'application/json' },
      });
      if (!res.ok) throw new Error(GEOCODER.UNABLE_TO_LOCATE_ERROR);
      const json = (await res.json()) as Array<any>;
      if (!Array.isArray(json) || json.length === 0) {
        setLocateMsg(DASHBOARD_FILTERS.NOT_FOUND);
        return;
      }
      const first = json[0];
      const lat = Number(first?.lat);
      const lon = Number(first?.lon);
      const bb = first?.boundingbox;
      if (Array.isArray(bb) && bb.length === 4) {
        const south = Number(bb[0]);
        const north = Number(bb[1]);
        const west = Number(bb[2]);
        const east = Number(bb[3]);
        if ([south, north, west, east].every(Number.isFinite)) {
          map.fitBounds(
            [
              [south, west],
              [north, east],
            ],
            { padding: [24, 24] },
          );
          setLocateMsg(`${DASHBOARD_FILTERS.LOCATED} ${raw}`);
          return;
        }
      }
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        map.flyTo([lat, lon], 14, { duration: 0.8 });
        setLocateMsg(`${DASHBOARD_FILTERS.LOCATED} ${raw}`);
        return;
      }
      setLocateMsg(DASHBOARD_FILTERS.NOT_FOUND);
    } catch (e) {
      setLocateMsg(e instanceof Error ? e.message : DASHBOARD_FILTERS.UNABLE_TO_LOCATE);
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
      {/* Filter bar: Circle, Ward, Colony, date range, action buttons */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-5">
          <Input
            placeholder={t('COMMON_FILTER', DASHBOARD_FILTERS.CIRCLE)}
            value={circle}
            onChange={(e) => setCircle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') locateOnMap();
            }}
            className="h-9 w-66 rounded-lg border-slate-300 bg-slate-50 text-sm"
          />
          <Input
            placeholder={t('MAP_SELECT_WARD', DASHBOARD_FILTERS.WARD)}
            value={ward}
            onChange={(e) => setWard(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') locateOnMap();
            }}
            className="h-9 w-66 rounded-lg border-slate-300 bg-slate-50 text-sm"
          />
          <Input
            placeholder={t('FORM_LOCALITY', DASHBOARD_FILTERS.COLONY)}
            value={colony}
            onChange={(e) => setColony(e.target.value)}
            className="h-9 w-66 rounded-lg border-slate-300 bg-slate-50 text-sm"
          />
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-9 min-w-[240px] justify-start gap-2 rounded-lg border-slate-300 bg-slate-50 text-left font-normal text-slate-600"
              >
                <CalendarIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">{formatDateRange(dateRange)}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <div className="px-4 py-3 text-sm font-medium text-slate-600 border-b border-slate-200">
                {t('COMMON_SELECT', DASHBOARD_FILTERS.ENTER_DATE_RANGE)}
              </div>
              <Calendar
                mode="range"
                selected={dateRange}
                onSelect={setDateRange}
                numberOfMonths={1}
              />
            </PopoverContent>
          </Popover>
          <Button
            type="button"
            className="h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4"
            disabled={Boolean(searching)}
            onClick={() => {
              onSearch({
                ward: ward.trim() || undefined,
                fromDate: toYmd(dateRange?.from),
                toDate: toYmd(dateRange?.to ?? dateRange?.from),
              });
            }}
            title={t('COMMON_SEARCH', DASHBOARD_FILTERS.SEARCH)}
          >
            {t('COMMON_SEARCH', DASHBOARD_FILTERS.SEARCH)}
          </Button>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full bg-red-500 text-white hover:bg-red-600 hover:text-white"
              onClick={handleClearFilters}
            title={t('COMMON_CLEAR', TOOLTIPS.CLEAR_FILTERS)}
            >
              <X className="h-4 w-4" />
            </Button>
            {/* Refresh icon removed */}
            {/* More options icon removed */}
          </div>
        </div>
        {(isLocating || locateMsg) && (
          <div className="mt-2 text-xs text-slate-600">
            {isLocating ? DASHBOARD_FILTERS.LOCATING : locateMsg}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-4 py-2 text-sm">
            {error}
          </div>
        )}
        {/* Metric cards row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* parcelStats */}
          <Card
            className={`overflow-hidden border border-slate-200 shadow-md relative text-slate-800 font-sans ${contentOpacity} ${contentTransition}`}
            style={{
              background: CARD_BG,
              ...(loaded ? { transform: 'translateY(0)' } : { transform: 'translateY(8px)' }),
            }}
          >
            <CardHeader className="pb-2 relative flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold text-slate-800">{t('DASHBOARD_CHARTS_PARCELS', DASHBOARD_CHARTS.PARCELS)}</CardTitle>
              <span className="text-xl font-bold tabular-nums text-slate-900">{formatStat(parcel?.total)}</span>
            </CardHeader>
            <div className="mx-6 border-b border-slate-200 shrink-0" aria-hidden />
            <CardContent className="pt-3 relative space-y-2 text-sm text-slate-700">
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_BUILD_UP', DASHBOARD_CHARTS.BUILD_UP)}</span>
                <span className="font-semibold tabular-nums">{formatStat(parcel?.buildUp)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DATA_TABLE_VACANT', DASHBOARD_CHARTS.VACANT)}</span>
                <span className="font-semibold tabular-nums">{formatStat(parcel?.vacant)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_NEW_RECORDS', DASHBOARD_CHARTS.NEW_RECORDS)}</span>
                <span className="font-semibold tabular-nums">{formatStat(parcel?.newRecords)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_UPLOADED', DASHBOARD_CHARTS.UPLOADED)}</span>
                <span className="font-semibold tabular-nums">{formatStat(parcel?.uploaded)}</span>
              </div>
            </CardContent>
          </Card>

          {/* buildingStats */}
          <Card
            className={`overflow-hidden border border-slate-200 shadow-md relative text-slate-800 font-sans ${contentOpacity} ${contentTransition}`}
            style={{
              background: CARD_BG,
              ...(loaded ? { transform: 'translateY(0)' } : { transform: 'translateY(8px)' }),
            }}
          >
            <CardHeader className="pb-2 relative flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold text-slate-800">{t('DASHBOARD_CHARTS_BUILDINGS', DASHBOARD_CHARTS.BUILDINGS)}</CardTitle>
              <span className="text-xl font-bold tabular-nums text-slate-900">{formatStat(building?.total)}</span>
            </CardHeader>
            <div className="mx-6 border-b border-slate-200 shrink-0" aria-hidden />
            <CardContent className="pt-3 relative space-y-2 text-sm text-slate-700">
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_RESIDENTIAL', DASHBOARD_CHARTS.RESIDENTIAL)}</span>
                <span className="font-semibold tabular-nums">{formatStat(building?.residential)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_COMMERCIAL', DASHBOARD_CHARTS.COMMERCIAL)}</span>
                <span className="font-semibold tabular-nums">{formatStat(building?.commercial)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_MIXED', DASHBOARD_CHARTS.MIXED)}</span>
                <span className="font-semibold tabular-nums">{formatStat(building?.mixed)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_NEW_RECORDS', DASHBOARD_CHARTS.NEW_RECORDS)}</span>
                <span className="font-semibold tabular-nums">{formatStat(building?.newRecords)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_UPLOADED', DASHBOARD_CHARTS.UPLOADED)}</span>
                <span className="font-semibold tabular-nums">{formatStat(building?.uploaded)}</span>
              </div>
            </CardContent>
          </Card>

          {/* portionStats */}
          <Card
            className={`overflow-hidden border border-slate-200 shadow-md relative font-sans ${contentOpacity} ${contentTransition}`}
            style={{
              background: CARD_BG,
              ...(loaded ? { transform: 'translateY(0)' } : { transform: 'translateY(8px)' }),
            }}
          >
            <CardHeader className="pb-2 relative flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold text-slate-800">{t('DASHBOARD_CHARTS_PORTIONS', DASHBOARD_CHARTS.PORTIONS)}</CardTitle>
              <span className="text-xl font-bold tabular-nums text-slate-900">{formatStat(portion?.total)}</span>
            </CardHeader>
            <div className="mx-6 border-b border-slate-200 shrink-0" aria-hidden />
            <CardContent className="pt-3 relative space-y-2 text-sm text-slate-700">
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_RESIDENTIAL', DASHBOARD_CHARTS.RESIDENTIAL)}</span>
                <span className="font-semibold tabular-nums">{formatStat(portion?.residential)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_NON_RESIDENTIAL', DASHBOARD_CHARTS.NON_RESIDENTIAL)}</span>
                <span className="font-semibold tabular-nums">{formatStat(portion?.nonResidential)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_MIXED', DASHBOARD_CHARTS.MIXED)}</span>
                <span className="font-semibold tabular-nums">{formatStat(portion?.mixed)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DATA_TABLE_OCCUPIED', DASHBOARD_CHARTS.OCCUPIED)}</span>
                <span className="font-semibold tabular-nums">{formatStat(portion?.occupied)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DATA_TABLE_VACANT', DASHBOARD_CHARTS.VACANT)}</span>
                <span className="font-semibold tabular-nums">{formatStat(portion?.vacant)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_NEW_RECORDS', DASHBOARD_CHARTS.NEW_RECORDS)}</span>
                <span className="font-semibold tabular-nums">{formatStat(portion?.newRecords)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal opacity-95">{t('DASHBOARD_CHARTS_UPLOADED', DASHBOARD_CHARTS.UPLOADED)}</span>
                <span className="font-semibold tabular-nums">{formatStat(portion?.uploaded)}</span>
              </div>
            </CardContent>
          </Card>

          {/* userStats */}
          <Card
            className={`overflow-hidden border border-slate-200 shadow-md relative text-slate-800 font-sans ${contentOpacity} ${contentTransition}`}
            style={{
              background: CARD_BG,
              ...(loaded ? { transform: 'translateY(0)' } : { transform: 'translateY(8px)' }),
            }}
          >
            <CardHeader className="pb-2 relative flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold text-slate-800">{t('USER_TITLE', DASHBOARD_CHARTS.USERS)}</CardTitle>
              <span className="text-xl font-bold tabular-nums text-slate-900">{formatStat(user?.total)}</span>
            </CardHeader>
            <div className="mx-6 border-b border-slate-200 shrink-0" aria-hidden />
            <CardContent className="pt-3 relative space-y-2 text-sm text-slate-700">
              <div className="flex justify-between">
                <span className="font-normal">{t('COMMON_ACTIVE', DASHBOARD_CHARTS.ACTIVE)}</span>
                <span className="font-semibold tabular-nums">{formatStat(user?.active)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal">{t('COMMON_INACTIVE', DASHBOARD_CHARTS.INACTIVE)}</span>
                <span className="font-semibold tabular-nums">{formatStat(user?.inactive)}</span>
              </div>
              {user?.byRole && Object.keys(user.byRole).length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-200 space-y-1">
                  <p className="font-medium text-slate-800 text-xs">{t('USER_ROLES', DASHBOARD_CHARTS.BY_ROLE)}</p>
                  {Object.entries(user.byRole).map(([role, count]) => (
                    <div key={role} className="flex justify-between text-xs text-slate-700">
                      <span>{role.replace(/_/g, ' ')}</span>
                      <span className="font-semibold tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Bar chart row */}
        <div
          className={`grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[320px] ${contentOpacity} ${contentTransition}`}
          style={loaded ? { transform: 'translateY(0)' } : { transform: 'translateY(12px)' }}
        >
          <Card className="p-4">
            <div className="mb-2">
              <h2 className="text-sm font-semibold text-slate-800">{t('DASHBOARD_CHARTS_DAILY_PARCELS_CREATED', DASHBOARD_CHARTS.DAILY_PARCELS_CREATED)}</h2>
              <p className="text-xs text-slate-500">{t('DASHBOARD_CHARTS_PARCELS_CREATED_DESC', DASHBOARD_CHARTS.PARCELS_CREATED_DESC)}</p>
            </div>
            <ChartContainer config={{ value: { color: '#0ea5e9' } }} className="h-[280px] w-full">
              <BarChart data={parcelsBarData} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, yMaxParcels]} tick={{ fontSize: 12 }} />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.15)' }}
                  formatter={(value: number) => [`${value}`, t('DASHBOARD_CHARTS_PARCELS', FEATURE_LABELS.PARCELS_CREATED)]}
                  labelFormatter={(label: string) => label}
                />
                <Bar dataKey="value" fill="#0ea5e9" radius={[4, 4, 0, 0]} animationDuration={600} />
              </BarChart>
            </ChartContainer>
          </Card>

          <Card className="p-4">
            <div className="mb-2">
              <h2 className="text-sm font-semibold text-slate-800">{t('DASHBOARD_CHARTS_WARD_WISE_COUNTS', DASHBOARD_CHARTS.WARD_WISE_COUNTS)}</h2>
              <p className="text-xs text-slate-500">{t('DASHBOARD_CHARTS_WARD_WISE_DESC', DASHBOARD_CHARTS.WARD_WISE_DESC)}</p>
            </div>
            <ChartContainer config={{ value: { color: '#0ea5e9' } }} className="h-[280px] w-full">
              <BarChart data={wardBarData} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, yMaxWard]} tick={{ fontSize: 12 }} />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.15)' }}
                  formatter={(value: number) => [`${value}`, wardMetricConfig[selectedWardMetric].label]}
                  labelFormatter={(label: string) => label}
                />
                <Bar
                  dataKey={selectedWardMetric}
                  name={wardMetricConfig[selectedWardMetric].label}
                  fill={wardMetricConfig[selectedWardMetric].color}
                  radius={[4, 4, 0, 0]}
                  animationDuration={600}
                />
              </BarChart>
            </ChartContainer>
            <div className="mt-4 flex flex-wrap gap-2">
              {(['parcels', 'buildings', 'portions'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedWardMetric(key)}
                  className={`h-7 px-3 rounded-full border text-xs font-medium transition-colors ${
                    selectedWardMetric === key
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {wardMetricConfig[key].label}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
