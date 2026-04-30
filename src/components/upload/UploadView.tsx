"use client";

import React, { useRef, useState } from 'react';
import { Upload as UploadIcon, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { uploadParcelGeoJSON, uploadBuildingGeoJSON, uploadPortionGeoJSON } from '../../api/config/Uploaddata';
import { UPLOAD, COMMON } from '../../constants/strings';

type UploadType = 'parcel' | 'building' | 'portion';

export default function UploadView() {
  const uiLanguage = (() => {
    if (typeof window === 'undefined') return 'en';
    const saved = localStorage.getItem('gis_ui_language');
    return saved === 'hi' || saved === 'te' || saved === 'ta' || saved === 'en' ? saved : 'en';
  })();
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
  const localizeMissingUploadText = (
    key: 'UPLOAD_CRS_REQUIREMENT' | 'UPLOAD_PARCEL_PROPERTIES' | 'UPLOAD_BUILDING_PROPERTIES' | 'UPLOAD_PORTION_PROPERTIES',
    fallback: string
  ) => {
    if (uiLanguage === 'ta') {
      if (key === 'UPLOAD_CRS_REQUIREMENT') return 'உங்கள் GeoJSON கோப்பில் EPSG குறியீடு (எ.கா. EPSG:3857, EPSG:4326) உடன் Coordinate Reference System (CRS) குறிப்பிடப்பட்டிருப்பதை உறுதிசெய்க. "WGS 84" போன்ற பொதுவான சொற்களை பயன்படுத்த வேண்டாம்.';
      if (key === 'UPLOAD_PARCEL_PROPERTIES') return 'உங்கள் GeoJSON கோப்பில் ZONE, CIRCLE, WARD, COLONY மற்றும் DOCKET NO போன்ற பண்புகள் இடம்பெறலாம்.';
      if (key === 'UPLOAD_BUILDING_PROPERTIES') return 'உங்கள் GeoJSON கோப்பில் parent parcel reference, building ID போன்ற review-to-buildings பண்புகள் இடம்பெறலாம்.';
      if (key === 'UPLOAD_PORTION_PROPERTIES') return 'உங்கள் GeoJSON கோப்பு தனித்தனி portions/units-ஐ parent building/parcel reference-உடன் காட்ட வேண்டும்.';
    }
    if (uiLanguage === 'te') {
      if (key === 'UPLOAD_CRS_REQUIREMENT') return 'మీ GeoJSON ఫైల్‌లో EPSG కోడ్ (ఉదా: EPSG:3857, EPSG:4326)తో Coordinate Reference System (CRS) పేర్కొనబడిందని నిర్ధారించండి. "WGS 84" వంటి సాధారణ పదాలను ఉపయోగించవద్దు.';
      if (key === 'UPLOAD_PARCEL_PROPERTIES') return 'మీ GeoJSON ఫైల్‌లో ZONE, CIRCLE, WARD, COLONY మరియు DOCKET NO వంటి ప్రాపర్టీలు ఉండవచ్చు.';
      if (key === 'UPLOAD_BUILDING_PROPERTIES') return 'మీ GeoJSON ఫైల్‌లో parent parcel reference, building ID వంటి review-to-buildings ప్రాపర్టీలు ఉండవచ్చు.';
      if (key === 'UPLOAD_PORTION_PROPERTIES') return 'మీ GeoJSON ఫైల్‌లో parent building/parcel reference‌తో individual portions/units చూపించాలి.';
    }
    if (uiLanguage === 'hi') {
      if (key === 'UPLOAD_CRS_REQUIREMENT') return 'कृपया सुनिश्चित करें कि आपकी GeoJSON फ़ाइल में Coordinate Reference System (CRS) EPSG कोड (जैसे EPSG:3857, EPSG:4326) के साथ दिया गया हो। "WGS 84" जैसे सामान्य शब्दों से बचें।';
      if (key === 'UPLOAD_PARCEL_PROPERTIES') return 'आपकी GeoJSON फ़ाइल में ZONE, CIRCLE, WARD, COLONY और DOCKET NO जैसी properties शामिल हो सकती हैं।';
      if (key === 'UPLOAD_BUILDING_PROPERTIES') return 'आपकी GeoJSON फ़ाइल में parent parcel reference, building ID जैसी review-to-buildings properties शामिल हो सकती हैं।';
      if (key === 'UPLOAD_PORTION_PROPERTIES') return 'आपकी GeoJSON फ़ाइल में parent building/parcel reference के साथ individual portions/units दर्शाए जाने चाहिए।';
    }
    return fallback;
  };
  const PARCEL_INSTRUCTIONS = [
    t('UPLOAD_GEOJSON_ONLY', UPLOAD.GEOJSON_ONLY),
    t('UPLOAD_CRS_REQUIREMENT', localizeMissingUploadText('UPLOAD_CRS_REQUIREMENT', UPLOAD.CRS_REQUIREMENT)),
    t('UPLOAD_POLYGON_ONLY', UPLOAD.POLYGON_ONLY),
    t('UPLOAD_PARCEL_PROPERTIES', localizeMissingUploadText('UPLOAD_PARCEL_PROPERTIES', UPLOAD.PARCEL_PROPERTIES)),
  ];

  const BUILDING_INSTRUCTIONS = [
    t('UPLOAD_GEOJSON_ONLY', UPLOAD.GEOJSON_ONLY),
    t('UPLOAD_CRS_REQUIREMENT', localizeMissingUploadText('UPLOAD_CRS_REQUIREMENT', UPLOAD.CRS_REQUIREMENT)),
    t('UPLOAD_POLYGON_ONLY', UPLOAD.POLYGON_ONLY),
    t('UPLOAD_BUILDING_PROPERTIES', localizeMissingUploadText('UPLOAD_BUILDING_PROPERTIES', UPLOAD.BUILDING_PROPERTIES)),
  ];

  const PORTION_INSTRUCTIONS = [
    t('UPLOAD_GEOJSON_ONLY', UPLOAD.GEOJSON_ONLY),
    t('UPLOAD_CRS_REQUIREMENT', localizeMissingUploadText('UPLOAD_CRS_REQUIREMENT', UPLOAD.CRS_REQUIREMENT)),
    t('UPLOAD_POLYGON_ONLY', UPLOAD.POLYGON_ONLY),
    t('UPLOAD_PORTION_PROPERTIES', localizeMissingUploadText('UPLOAD_PORTION_PROPERTIES', UPLOAD.PORTION_PROPERTIES)),
  ];
  const parcelInputRef = useRef<HTMLInputElement>(null);
  const buildingInputRef = useRef<HTMLInputElement>(null);
  const portionInputRef = useRef<HTMLInputElement>(null);
  const [parcelFile, setParcelFile] = useState<File | null>(null);
  const [buildingFile, setBuildingFile] = useState<File | null>(null);
  const [portionFile, setPortionFile] = useState<File | null>(null);
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [buildingError, setBuildingError] = useState<string | null>(null);
  const [portionError, setPortionError] = useState<string | null>(null);
  const [parcelUploadMessage, setParcelUploadMessage] = useState<string | null>(null);
  const [parcelUploadLoading, setParcelUploadLoading] = useState(false);
  const [buildingUploadMessage, setBuildingUploadMessage] = useState<string | null>(null);
  const [buildingUploadLoading, setBuildingUploadLoading] = useState(false);
  const [portionUploadMessage, setPortionUploadMessage] = useState<string | null>(null);
  const [portionUploadLoading, setPortionUploadLoading] = useState(false);

  const accept = '.geojson,application/geo+json,application/json';

  const validateAndSetFile = (file: File, type: UploadType) => {
    setParcelUploadMessage(null);
    setBuildingUploadMessage(null);
    setPortionUploadMessage(null);
    const name = file.name.toLowerCase();
    if (!name.endsWith('.geojson') && file.type !== 'application/geo+json' && file.type !== 'application/json') {
      if (type === 'parcel') {
        setParcelError(UPLOAD.GEOJSON_ONLY);
        setParcelFile(null);
      } else if (type === 'building') {
        setBuildingError(UPLOAD.GEOJSON_ONLY);
        setBuildingFile(null);
      } else {
        setPortionError(UPLOAD.GEOJSON_ONLY);
        setPortionFile(null);
      }
      return;
    }
    if (type === 'parcel') {
      setParcelError(null);
      setParcelFile(file);
    } else if (type === 'building') {
      setBuildingError(null);
      setBuildingFile(file);
    } else {
      setPortionError(null);
      setPortionFile(file);
    }
  };

  const handleParcelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSetFile(file, 'parcel');
      // If validation failed, parcelFile will be null and parcelError set
      if (!parcelError) {
        setParcelUploadLoading(true);
        void uploadParcelGeoJSON(file)
          .then((res: any) => {
            const msg =
              (res && typeof res === 'object' && 'message' in res && typeof res.message === 'string'
                ? res.message
                : `${UPLOAD.PARCEL_TITLE} GeoJSON ${UPLOAD.UPLOAD_SUCCESS}`);
            setParcelUploadMessage(msg);
          })
          .catch((err: unknown) => {
            setParcelUploadMessage(
              err instanceof Error ? err.message : `${UPLOAD.UPLOAD_FAILED} parcel GeoJSON.`
            );
          })
          .finally(() => {
            setParcelUploadLoading(false);
          });
      }
    }
    e.target.value = '';
  };

  const handleBuildingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSetFile(file, 'building');
      setBuildingUploadLoading(true);
      void uploadBuildingGeoJSON(file)
        .then((res: any) => {
          const msg =
            res && typeof res === 'object' && 'message' in res && typeof res.message === 'string'
              ? res.message
              : `${UPLOAD.BUILDING_TITLE} GeoJSON ${UPLOAD.UPLOAD_SUCCESS}`;
          setBuildingUploadMessage(msg);
        })
        .catch((err: unknown) => {
          setBuildingUploadMessage(
            err instanceof Error ? err.message : `${UPLOAD.UPLOAD_FAILED} building GeoJSON.`
          );
        })
        .finally(() => {
          setBuildingUploadLoading(false);
        });
    }
    e.target.value = '';
  };

  const handlePortionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSetFile(file, 'portion');
      setPortionUploadLoading(true);
      void uploadPortionGeoJSON(file)
        .then((res: any) => {
          const msg =
            res && typeof res === 'object' && 'message' in res && typeof res.message === 'string'
              ? res.message
              : `${UPLOAD.PORTION_TITLE} GeoJSON ${UPLOAD.UPLOAD_SUCCESS}`;
          setPortionUploadMessage(msg);
        })
        .catch((err: unknown) => {
          setPortionUploadMessage(
            err instanceof Error ? err.message : `${UPLOAD.UPLOAD_FAILED} portion GeoJSON.`
          );
        })
        .finally(() => {
          setPortionUploadLoading(false);
        });
    }
    e.target.value = '';
  };

  const renderCard = (
    type: UploadType,
    title: string,
    instructions: string[],
    inputRef: React.RefObject<HTMLInputElement | null>,
    file: File | null,
    error: string | null,
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  ) => (
    <div className="flex-1 min-w-[280px] rounded-xl border border-slate-200 bg-slate-50/80 p-6 shadow-sm">
      <h2 className="text-xl font-bold text-slate-800 mb-4">{title}</h2>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={onFileChange}
        className="hidden"
      />
      <Button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={
          (type === 'parcel' && parcelUploadLoading) ||
          (type === 'building' && buildingUploadLoading) ||
          (type === 'portion' && portionUploadLoading)
        }
        className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
      >
        {type === 'parcel' && parcelUploadLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {t('UPLOAD_UPLOADING', UPLOAD.UPLOADING)}
          </>
        ) : type === 'building' && buildingUploadLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {t('UPLOAD_UPLOADING', UPLOAD.UPLOADING)}
          </>
        ) : type === 'portion' && portionUploadLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {t('UPLOAD_UPLOADING', UPLOAD.UPLOADING)}
          </>
        ) : (
          <>
            <UploadIcon className="w-5 h-5" />
            {t('UPLOAD_CHOOSE_FILE', UPLOAD.CHOOSE_FILE)}
          </>
        )}
      </Button>
      {file && (
        <p className="mt-2 text-sm text-slate-600 truncate" title={file.name}>
          {file.name}
        </p>
      )}
      {type === 'parcel' && parcelUploadLoading && (
        <p className="mt-2 text-sm text-slate-600">{UPLOAD.UPLOADING_PARCEL}</p>
      )}
      {type === 'parcel' && parcelUploadMessage && !error && (
        <p className="mt-2 text-sm text-emerald-600">{parcelUploadMessage}</p>
      )}
      {type === 'building' && buildingUploadLoading && (
        <p className="mt-2 text-sm text-slate-600">{UPLOAD.UPLOADING_BUILDING}</p>
      )}
      {type === 'building' && buildingUploadMessage && !error && (
        <p className="mt-2 text-sm text-emerald-600">{buildingUploadMessage}</p>
      )}
      {type === 'portion' && portionUploadLoading && (
        <p className="mt-2 text-sm text-slate-600">{UPLOAD.UPLOADING_PORTION}</p>
      )}
      {type === 'portion' && portionUploadMessage && !error && (
        <p className="mt-2 text-sm text-emerald-600">{portionUploadMessage}</p>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <ul className="mt-6 space-y-2 text-sm text-slate-600 list-disc list-inside">
        {instructions.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-auto">
      <div className="p-6 max-w-6xl mx-auto w-full">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {renderCard(
            'parcel',
            t('UPLOAD_PARCEL_TITLE', UPLOAD.PARCEL_TITLE),
            PARCEL_INSTRUCTIONS,
            parcelInputRef,
            parcelFile,
            parcelError,
            handleParcelChange
          )}
          {renderCard(
            'building',
            t('UPLOAD_BUILDING_TITLE', UPLOAD.BUILDING_TITLE),
            BUILDING_INSTRUCTIONS,
            buildingInputRef,
            buildingFile,
            buildingError,
            handleBuildingChange
          )}
          {renderCard(
            'portion',
            t('UPLOAD_PORTION_TITLE', UPLOAD.PORTION_TITLE),
            PORTION_INSTRUCTIONS,
            portionInputRef,
            portionFile,
            portionError,
            handlePortionChange
          ) }
        </div>
      </div>
    </div>
  );
}
