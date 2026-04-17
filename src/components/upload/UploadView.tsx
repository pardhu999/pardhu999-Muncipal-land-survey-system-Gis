"use client";

import React, { useRef, useState } from 'react';
import { Upload as UploadIcon, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { uploadParcelGeoJSON, uploadBuildingGeoJSON, uploadPortionGeoJSON } from '../../api/config/Uploaddata';
import { UPLOAD, COMMON } from '../../constants/strings';

type UploadType = 'parcel' | 'building' | 'portion';

const PARCEL_INSTRUCTIONS = [
  UPLOAD.GEOJSON_ONLY,
  UPLOAD.CRS_REQUIREMENT,
  UPLOAD.POLYGON_ONLY,
  UPLOAD.PARCEL_PROPERTIES,
];

const BUILDING_INSTRUCTIONS = [
  UPLOAD.GEOJSON_ONLY,
  UPLOAD.CRS_REQUIREMENT,
  UPLOAD.POLYGON_ONLY,
  UPLOAD.BUILDING_PROPERTIES,
];

const PORTION_INSTRUCTIONS = [
  UPLOAD.GEOJSON_ONLY,
  UPLOAD.CRS_REQUIREMENT,
  UPLOAD.POLYGON_ONLY,
  UPLOAD.PORTION_PROPERTIES,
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
            {UPLOAD.UPLOADING}
          </>
        ) : type === 'building' && buildingUploadLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {UPLOAD.UPLOADING}
          </>
        ) : type === 'portion' && portionUploadLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {UPLOAD.UPLOADING}
          </>
        ) : (
          <>
            <UploadIcon className="w-5 h-5" />
            {UPLOAD.CHOOSE_FILE}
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
            UPLOAD.PARCEL_TITLE,
            PARCEL_INSTRUCTIONS,
            parcelInputRef,
            parcelFile,
            parcelError,
            handleParcelChange
          )}
          {renderCard(
            'building',
            UPLOAD.BUILDING_TITLE,
            BUILDING_INSTRUCTIONS,
            buildingInputRef,
            buildingFile,
            buildingError,
            handleBuildingChange
          )}
          {renderCard(
            'portion',
            UPLOAD.PORTION_TITLE,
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
