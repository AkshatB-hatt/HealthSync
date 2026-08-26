"use client";

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Trash2, 
  Clock, 
  Pill, 
  MapPin, 
  AlertTriangle, 
  Info, 
  ShieldAlert, 
  Check, 
  Loader 
} from 'lucide-react';

/*
  FILE PURPOSE:
  Medication scheduler and region-aware reference lookup view (/medications).

  WHY IT EXISTS:
  Provides an interface for Indian/US medicine queries, clinical safety warning highlights,
  and daily dosing reminder triggers.

  NEXT.JS ROLE:
  This is a Client Component (`"use client"`). Dynamic state triggers (search queries, region switches,
  dosing forms modal) are client-side.

  DATA FLOW:
  Search UI -> GET /api/medications/search -> Display details
  Schedule UI -> POST /api/medications -> DB Insert -> Refresh schedule list
*/

interface MedicineSearchResult {
  _id?: string;
  brandName: string;
  genericName: string;
  activeIngredient: string;
  uses: string;
  sideEffects: string;
  warnings: string;
  precautions: string;
  storageInfo: string;
}

interface UserReminder {
  dosage: string;
  frequency: string;
  times: string[];
  isActive: boolean;
}

interface UserMedication {
  _id: string;
  brandName: string;
  genericName: string;
  activeIngredient: string;
  reminders: UserReminder[];
}

export default function MedicationsPage() {
  const [region, setRegion] = useState<'IN' | 'US'>('IN');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<MedicineSearchResult[]>([]);
  
  const [activeMeds, setActiveMeds] = useState<UserMedication[]>([]);
  const [medsLoading, setMedsLoading] = useState(true);
  
  // Schedule form state
  const [selectedMed, setSelectedMed] = useState<MedicineSearchResult | null>(null);
  const [dosage, setDosage] = useState('1 Tablet');
  const [frequency, setFrequency] = useState('Daily');
  const [alarmTime, setAlarmTime] = useState('08:00');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // 1. Fetch user's active medication schedules
  const fetchActiveMeds = async () => {
    try {
      const res = await fetch('/api/medications');
      if (res.ok) {
        const data = await res.ok ? await res.json() : [];
        setActiveMeds(data);
      }
    } catch (err) {
      console.error('Failed to load active medications schedule:', err);
    } finally {
      setMedsLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveMeds();
  }, []);

  // 2. Perform search queries
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setSearchLoading(true);
    setSearchResults([]);
    setSelectedMed(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/medications/search?query=${encodeURIComponent(searchQuery)}&region=${region}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setSearchLoading(false);
    }
  };

  // 3. Save new medication to active reminders list
  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMed) return;

    setSubmitLoading(true);
    setFormError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/medications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: selectedMed.brandName,
          genericName: selectedMed.genericName,
          activeIngredient: selectedMed.activeIngredient,
          reminders: [{
            dosage,
            frequency,
            times: [alarmTime],
            isActive: true
          }]
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to save medication');
      }

      setSuccessMsg(`Added ${selectedMed.brandName} to your dosing schedule!`);
      setSelectedMed(null);
      fetchActiveMeds(); // Reload list
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSubmitLoading(false);
    }
  };

  // 4. Delete an active medication schedule
  const handleDeleteSchedule = async (id: string) => {
    try {
      const res = await fetch(`/api/medications?id=${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchActiveMeds();
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Medications</h1>
        <p className="text-slate-500 mt-1">Configure your region-aware dosing catalog, set timers, and review clinical safety notes.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side: Search & Clinical details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-800">Search Reference Catalog</h3>
              
              {/* Region Toggle */}
              <div className="flex rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border-color)' }}>
                <button
                  onClick={() => setRegion('IN')}
                  className="px-3 py-1.5 text-[10px] font-bold transition-all border-none cursor-pointer flex items-center gap-1"
                  style={region === 'IN'
                    ? { backgroundColor: '#2563eb', color: '#ffffff' }
                    : { backgroundColor: 'var(--bg-main)', color: 'var(--text-muted)' }}
                >
                  <MapPin className="w-3 h-3" />
                  India (IN)
                </button>
                <button
                  onClick={() => setRegion('US')}
                  className="px-3 py-1.5 text-[10px] font-bold transition-all border-none cursor-pointer flex items-center gap-1"
                  style={region === 'US'
                    ? { backgroundColor: '#2563eb', color: '#ffffff' }
                    : { backgroundColor: 'var(--bg-main)', color: 'var(--text-muted)' }}
                >
                  <MapPin className="w-3 h-3" />
                  United States (US)
                </button>
              </div>
            </div>

            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder={`Search ${region === 'IN' ? 'Dolo, Combiflam, Becosules...' : 'Tylenol, Advil, Loratadine...'}`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <Search className="absolute left-3.5 top-3 text-slate-400 w-4.5 h-4.5" />
              </div>
              <button 
                type="submit"
                disabled={searchLoading}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-xl transition-all border-none cursor-pointer flex items-center justify-center min-w-24 disabled:opacity-50 text-xs"
              >
                {searchLoading ? <Loader className="w-4 h-4 animate-spin" /> : 'Search'}
              </button>
            </form>
          </div>

          {/* Search Results Display */}
          {searchResults.length > 0 && (
            <div className="space-y-6">
              {searchResults.map((med, index) => (
                <div key={index} className="glass-panel p-6 rounded-2xl space-y-4 border-l-4 border-l-blue-500">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900">{med.brandName}</h4>
                      <p className="text-xs text-slate-500">Generic: {med.genericName}</p>
                    </div>
                    <button
                      onClick={() => setSelectedMed(med)}
                      className="bg-blue-50 text-blue-650 hover:bg-blue-100 font-bold py-1.5 px-3 rounded-lg border-none cursor-pointer text-[10px] flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>AddTo Schedule</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <span className="font-bold text-slate-500 block">Uses:</span>
                      <p className="text-slate-600 leading-relaxed">{med.uses}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="font-bold text-slate-500 block">Storage:</span>
                      <p className="text-slate-600 leading-relaxed">{med.storageInfo}</p>
                    </div>
                  </div>

                  {/* Warnings and Precautions Alerts */}
                  <div className="space-y-3 pt-2">
                    {med.warnings && (
                      <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-xs space-y-1">
                        <div className="flex items-center gap-2 font-bold">
                          <ShieldAlert className="w-4 h-4" />
                          <span>Contraindications & Warnings</span>
                        </div>
                        <p className="leading-relaxed pl-6">{med.warnings}</p>
                      </div>
                    )}

                    {med.precautions && (
                      <div className="bg-amber-50 border border-amber-200 text-amber-700 p-4 rounded-xl text-xs space-y-1">
                        <div className="flex items-center gap-2 font-bold">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Clinical Precautions</span>
                        </div>
                        <p className="leading-relaxed pl-6">{med.precautions}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Add Modal/Form & Active List */}
        <div className="space-y-6">
          {/* Success Banner */}
          {successMsg && (
            <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl text-xs flex items-center gap-2 font-bold">
              <Check className="w-4 h-4" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Dosing Configuration Box */}
          {selectedMed && (
            <div className="glass-panel p-6 rounded-2xl space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Pill className="w-4.5 h-4.5 text-blue-600" />
                <span>Configure {selectedMed.brandName}</span>
              </h3>

              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-650 text-xs p-3 rounded-xl">
                  {formError}
                </div>
              )}

              <form onSubmit={handleAddSchedule} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Dosage size</label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="e.g. 1 Tablet, 5ml"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs focus:outline-none"
                  >
                    <option value="Daily">Once Daily</option>
                    <option value="Twice Daily">Twice Daily</option>
                    <option value="Weekly">Weekly</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Alarm time</label>
                  <input
                    type="time"
                    value={alarmTime}
                    onChange={(e) => setAlarmTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs focus:outline-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={submitLoading}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded-lg border-none cursor-pointer text-xs disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {submitLoading ? <Loader className="w-3.5 h-3.5 animate-spin" /> : 'Save Reminders'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMed(null)}
                    className="px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2 rounded-lg border-none cursor-pointer text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Active Schedule Lists */}
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <h3 className="text-sm font-bold text-slate-800">My Active Reminders</h3>

            {medsLoading ? (
              <div className="flex justify-center py-6 text-slate-400">
                <Loader className="w-5 h-5 animate-spin" />
              </div>
            ) : activeMeds.length === 0 ? (
              <div className="text-slate-400 text-xs py-6 text-center">
                No active dosing reminders set.
              </div>
            ) : (
              <div className="space-y-3">
                {activeMeds.map((med) => (
                  <div key={med._id} className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between">
                    <div className="space-y-1">
                      <span className="font-bold text-slate-800 text-xs">{med.brandName}</span>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 font-semibold">
                        <Clock className="w-3 h-3 text-blue-500" />
                        <span>{med.reminders[0]?.dosage} - {med.reminders[0]?.times[0]} ({med.reminders[0]?.frequency})</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteSchedule(med._id)}
                      className="p-2 hover:bg-red-50 text-red-500 hover:text-red-650 transition-all border-none cursor-pointer bg-transparent rounded-lg"
                      aria-label="Remove reminder"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
