import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Pentagon, Square, Home, Info } from 'lucide-react';

interface WelcomeGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function WelcomeGuide({ isOpen, onClose }: WelcomeGuideProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl">Welcome to Municipal Land Survey System</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Workflow Steps */}
          <div>
            <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-600" />
              Data Collection Workflow
            </h3>
            <div className="space-y-4">
              {/* Step 1 - Parcels */}
              <div className="flex gap-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shrink-0">
                  <Pentagon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-blue-900 mb-1">Step 1: Draw Parcels</h4>
                  <p className="text-sm text-blue-700">
                    Click "Draw Parcel" in the toolbar → Click on the map to add points → Double-click to finish
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    Auto-generates ID: P00001, P00002, etc.
                  </p>
                </div>
              </div>

              {/* Step 2 - Buildings */}
              <div className="flex gap-4 p-3 bg-orange-50 rounded-lg border border-orange-200">
                <div className="w-10 h-10 bg-orange-600 rounded-lg flex items-center justify-center shrink-0">
                  <Square className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-orange-900 mb-1">Step 2: Draw Buildings</h4>
                  <p className="text-sm text-orange-700">
                    Click "Draw Building" → Draw INSIDE a parcel → Double-click to finish
                  </p>
                  <p className="text-xs text-orange-600 mt-1">
                    Auto-generates ID: P00001-B01, P00001-B02, etc.
                  </p>
                </div>
              </div>

              {/* Step 3 - Portions */}
              <div className="flex gap-4 p-3 bg-purple-50 rounded-lg border border-purple-200">
                <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center shrink-0">
                  <Home className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-purple-900 mb-1">Step 3: Add Portions (Property Units)</h4>
                  <p className="text-sm text-purple-700">
                    Select a building → Click "Add Portion" button in the right panel → Fill the form
                  </p>
                  <p className="text-xs text-purple-600 mt-1">
                    ⚠️ Portions are data-only (no drawing on map)
                  </p>
                  <p className="text-xs text-purple-600">
                    Auto-generates ID: P00001-B01-PT01, P00001-B01-PT02, etc.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Key Points */}
          <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
            <h3 className="text-sm font-medium mb-2">Important Notes:</h3>
            <ul className="text-sm text-slate-600 space-y-1.5">
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>All IDs are auto-generated following the hierarchy</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>Areas are auto-calculated when drawing polygons</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>Buildings must be drawn inside parcels</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>Portions are added through the building form (no drawing required)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-orange-600 mt-0.5">•</span>
                <span><strong>Edit Mode:</strong> Select a feature, click Edit (✏️), then drag vertices to reshape. Buildings must stay inside their parcel.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>Click the "?" icon in the toolbar anytime for help</span>
              </li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={onClose} className="w-full">
            Got it, Let's Start!
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
