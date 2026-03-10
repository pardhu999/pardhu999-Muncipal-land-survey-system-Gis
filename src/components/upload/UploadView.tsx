"use client";

import React, { useRef, useState } from 'react';
import { Upload as UploadIcon, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { uploadParcelGeoJSON, uploadBuildingGeoJSON, uploadPortionGeoJSON } from '../../api/config/Uploaddata';

type UploadType = 'parcel' | 'building' | 'portion';

const PARCEL_INSTRUCTIONS = [
  'Only .geojson files are accepted.',
  'Please ensure your GeoJSON file uses a Coordinate Reference System (CRS) specified with an EPSG code (e.g. EPSG:3857, EPSG:4326). Avoid using generic terms like \'WGS 84\'.',
  'Only polygon geometry types are permitted.',
  'Your GeoJSON file can include the following properties: ZONE, CIRCLE, WARD, COLONY and DOCKET NO.',
];

const BUILDING_INSTRUCTIONS = [
  'Only .geojson files are accepted.',
  'Please ensure your GeoJSON file uses a Coordinate Reference System (CRS) specified with an EPSG code (e.g. EPSG:3857, EPSG:4326). Avoid using generic terms like \'WGS 84\'.',
  'Only polygon geometry types are permitted.',
  'Your GeoJSON file can include properties relevant to buildings (e.g. parent parcel reference, building ID).',
];

const PORTION_INSTRUCTIONS = [
  'Only .geojson files are accepted.',
  'Please ensure your GeoJSON file uses a Coordinate Reference System (CRS) specified with an EPSG code (e.g. EPSG:3857, EPSG:4326). Avoid using generic terms like \'WGS 84\'.',
  'Only polygon geometry types are permitted.',
  'Your GeoJSON file should represent individual portions/units with references to parent building/parcel where applicable.',
];

export default function UploadView() {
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
        setParcelError('Only .geojson files are accepted.');
        setParcelFile(null);
      } else if (type === 'building') {
        setBuildingError('Only .geojson files are accepted.');
        setBuildingFile(null);
      } else {
        setPortionError('Only .geojson files are accepted.');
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
                : 'Parcel GeoJSON uploaded successfully.');
            setParcelUploadMessage(msg);
          })
          .catch((err: unknown) => {
            setParcelUploadMessage(
              err instanceof Error ? err.message : 'Failed to upload parcel GeoJSON.'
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
              : 'Building GeoJSON uploaded successfully.';
          setBuildingUploadMessage(msg);
        })
        .catch((err: unknown) => {
          setBuildingUploadMessage(
            err instanceof Error ? err.message : 'Failed to upload building GeoJSON.'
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
              : 'Portion GeoJSON uploaded successfully.';
          setPortionUploadMessage(msg);
        })
        .catch((err: unknown) => {
          setPortionUploadMessage(
            err instanceof Error ? err.message : 'Failed to upload portion GeoJSON.'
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
            Uploading...
          </>
        ) : type === 'building' && buildingUploadLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            Uploading...
          </>
        ) : type === 'portion' && portionUploadLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            Uploading...
          </>
        ) : (
          <>
            <UploadIcon className="w-5 h-5" />
            Choose File
          </>
        )}
      </Button>
      {file && (
        <p className="mt-2 text-sm text-slate-600 truncate" title={file.name}>
          {file.name}
        </p>
      )}
      {type === 'parcel' && parcelUploadLoading && (
        <p className="mt-2 text-sm text-slate-600">Uploading parcel GeoJSON...</p>
      )}
      {type === 'parcel' && parcelUploadMessage && !error && (
        <p className="mt-2 text-sm text-emerald-600">{parcelUploadMessage}</p>
      )}
      {type === 'building' && buildingUploadLoading && (
        <p className="mt-2 text-sm text-slate-600">Uploading building GeoJSON...</p>
      )}
      {type === 'building' && buildingUploadMessage && !error && (
        <p className="mt-2 text-sm text-emerald-600">{buildingUploadMessage}</p>
      )}
      {type === 'portion' && portionUploadLoading && (
        <p className="mt-2 text-sm text-slate-600">Uploading portion GeoJSON...</p>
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
            'Parcel',
            PARCEL_INSTRUCTIONS,
            parcelInputRef,
            parcelFile,
            parcelError,
            handleParcelChange
          )}
          {renderCard(
            'building',
            'Building',
            BUILDING_INSTRUCTIONS,
            buildingInputRef,
            buildingFile,
            buildingError,
            handleBuildingChange
          )}
          {renderCard(
            'portion',
            'Portion',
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
