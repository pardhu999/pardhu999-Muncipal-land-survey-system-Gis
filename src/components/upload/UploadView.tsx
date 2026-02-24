"use client";

import React, { useRef, useState } from 'react';
import { Upload as UploadIcon } from 'lucide-react';
import { Button } from '../ui/button';

type UploadType = 'parcel' | 'building';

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

export default function UploadView() {
  const parcelInputRef = useRef<HTMLInputElement>(null);
  const buildingInputRef = useRef<HTMLInputElement>(null);
  const [parcelFile, setParcelFile] = useState<File | null>(null);
  const [buildingFile, setBuildingFile] = useState<File | null>(null);
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [buildingError, setBuildingError] = useState<string | null>(null);

  const accept = '.geojson,application/geo+json,application/json';

  const validateAndSetFile = (file: File, type: UploadType) => {
    const name = file.name.toLowerCase();
    if (!name.endsWith('.geojson') && file.type !== 'application/geo+json' && file.type !== 'application/json') {
      if (type === 'parcel') {
        setParcelError('Only .geojson files are accepted.');
        setParcelFile(null);
      } else {
        setBuildingError('Only .geojson files are accepted.');
        setBuildingFile(null);
      }
      return;
    }
    if (type === 'parcel') {
      setParcelError(null);
      setParcelFile(file);
    } else {
      setBuildingError(null);
      setBuildingFile(file);
    }
  };

  const handleParcelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndSetFile(file, 'parcel');
    e.target.value = '';
  };

  const handleBuildingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndSetFile(file, 'building');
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
        className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg flex items-center justify-center gap-2"
      >
        <UploadIcon className="w-5 h-5" />
        Choose File
      </Button>
      {file && (
        <p className="mt-2 text-sm text-slate-600 truncate" title={file.name}>
          {file.name}
        </p>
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
      <div className="p-6 max-w-4xl mx-auto w-full">
        <div className="flex flex-col sm:flex-row gap-6">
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
        </div>
      </div>
    </div>
  );
}
