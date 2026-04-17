import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Pentagon, Square, Home, Info } from 'lucide-react';
import { DASHBOARD } from '../../constants/strings';

interface WelcomeGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function WelcomeGuide({ isOpen, onClose }: WelcomeGuideProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl">{DASHBOARD.WELCOME_TITLE}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Workflow Steps */}
          <div>
            <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-600" />
              {DASHBOARD.DATA_COLLECTION_WORKFLOW}
            </h3>
            <div className="space-y-4">
              {/* Step 1 - Parcels */}
              <div className="flex gap-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shrink-0">
                  <Pentagon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-blue-900 mb-1">{DASHBOARD.STEP_1_TITLE}</h4>
                  <p className="text-sm text-blue-700">
                    {DASHBOARD.STEP_1_DESC}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    {DASHBOARD.STEP_1_ID}
                  </p>
                </div>
              </div>

              {/* Step 2 - Buildings */}
              <div className="flex gap-4 p-3 bg-orange-50 rounded-lg border border-orange-200">
                <div className="w-10 h-10 bg-orange-600 rounded-lg flex items-center justify-center shrink-0">
                  <Square className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-orange-900 mb-1">{DASHBOARD.STEP_2_TITLE}</h4>
                  <p className="text-sm text-orange-700">
                    {DASHBOARD.STEP_2_DESC}
                  </p>
                  <p className="text-xs text-orange-600 mt-1">
                    {DASHBOARD.STEP_2_ID}
                  </p>
                </div>
              </div>

              {/* Step 3 - Portions */}
              <div className="flex gap-4 p-3 bg-purple-50 rounded-lg border border-purple-200">
                <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center shrink-0">
                  <Home className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-purple-900 mb-1">{DASHBOARD.STEP_3_TITLE}</h4>
                  <p className="text-sm text-purple-700">
                    {DASHBOARD.STEP_3_DESC}
                  </p>
                  <p className="text-xs text-purple-600 mt-1">
                    {DASHBOARD.STEP_3_WARNING}
                  </p>
                  <p className="text-xs text-purple-600">
                    {DASHBOARD.STEP_3_ID}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Key Points */}
          <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
            <h3 className="text-sm font-medium mb-2">{DASHBOARD.IMPORTANT_NOTES}</h3>
            <ul className="text-sm text-slate-600 space-y-1.5">
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>{DASHBOARD.NOTE_AUTO_ID}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>{DASHBOARD.NOTE_AUTO_AREA}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>{DASHBOARD.NOTE_BUILDINGS_INSIDE}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>{DASHBOARD.NOTE_PORTIONS_NO_DRAW}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-orange-600 mt-0.5">•</span>
                <span><strong>Edit Mode:</strong> {DASHBOARD.NOTE_EDIT_MODE}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-600 mt-0.5">•</span>
                <span>{DASHBOARD.NOTE_HELP}</span>
              </li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={onClose} className="w-full">
            {DASHBOARD.GOT_IT}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
