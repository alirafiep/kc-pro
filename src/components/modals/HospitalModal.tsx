import React from 'react';
import { Activity, Ambulance, BedDouble, DoorOpen, HeartPulse, Pill, Stethoscope, X } from 'lucide-react';
import { KERALA_HOSPITALS } from '../../shared/keralaDistricts';
import type { HudSnapshot, PlayerSaveData } from '../../shared/types';

interface HospitalModalProps {
  player: PlayerSaveData;
  hud: HudSnapshot;
  hospitalId: string;
  onClose: () => void;
  onDoctorTreat: () => void;
  onEmergencyRest: () => void;
  onBuyMedicine: (medId: 'first_aid' | 'tonic') => void;
  onToggleHospitalDoor: (hospitalId: string) => void;
  onTravelHospital: (hospitalId: string, x: number, z: number, name: string) => void;
  onDriveAmbulance: () => void;
}

export const HospitalModal: React.FC<HospitalModalProps> = ({
  player,
  hud,
  hospitalId,
  onClose,
  onDoctorTreat,
  onEmergencyRest,
  onBuyMedicine,
  onToggleHospitalDoor,
  onTravelHospital,
  onDriveAmbulance,
}) => {
  const hospital = KERALA_HOSPITALS.find((h) => h.id === hospitalId) ?? KERALA_HOSPITALS[0];
  const health = Math.round(player.vitals.health ?? 100);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl border border-[#ef4444]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#ef4444]/25 bg-[#1b1416]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#dc2626] flex items-center justify-center text-white">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#f5f1e6]">{hospital.name}</h2>
              <p className="text-xs text-[#d6b8b8] capitalize">
                {hospital.districtId} District · Reception, Doctor’s Room, Emergency Ward & Pharmacy
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hospital desk"
            className="p-2 rounded-lg bg-[#271b1e] hover:bg-[#382529] text-[#f5f1e6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll space-y-4">
          {/* Player Health Status Bar */}
          <div className="rounded-xl border border-white/10 bg-[#16231b] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[200px]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#f5f1e6] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#ef4444]" /> Current Patient Health
                </span>
                <span className="font-mono-num font-bold text-[#86efac]">{health}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#0a110d] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.max(4, Math.min(100, health))}%`,
                    backgroundColor: health > 60 ? '#22c55e' : health > 30 ? '#f59e0b' : '#ef4444',
                  }}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-sm font-bold text-[#d4a24c]">
                ₹{Math.round(player.money).toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => onToggleHospitalDoor(hospital.id)}
                className="px-3 py-1.5 rounded-lg bg-[#1d2e23] hover:bg-[#274030] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1"
              >
                <DoorOpen className="w-3.5 h-3.5 text-[#d4a24c]" />
                {hud.insideHospitalId === hospital.id ? 'Exit Front Door' : 'Enter Ward'}
              </button>
            </div>
          </div>

          {/* Hospital Clinical Services */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-[#17241c] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#f5f1e6]">
                  <Stethoscope className="w-4 h-4 text-[#4ade80]" /> Doctor’s Room Consultation
                </div>
                <p className="text-[11px] text-[#9aa898] mt-1">
                  Full medical checkup and treatment. Restores Health to 100%, Energy +50, and Hydration +40 immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={onDoctorTreat}
                className="w-full py-2 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-bold text-[#f5f1e6]"
              >
                Get Treated — ₹250
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#17241c] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#f5f1e6]">
                  <BedDouble className="w-4 h-4 text-[#60a5fa]" /> Emergency Ward Bed Rest
                </div>
                <p className="text-[11px] text-[#9aa898] mt-1">
                  Free public Kerala hospital care bed. Rest peacefully to recover Health (+45), Sleep, and Energy.
                </p>
              </div>
              <button
                type="button"
                onClick={onEmergencyRest}
                className="w-full py-2 rounded-lg bg-[#1d3b53] hover:bg-[#254b6a] text-xs font-bold text-[#e0f2fe]"
              >
                Rest in Emergency Bed (Free)
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#17241c] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#f5f1e6]">
                  <Pill className="w-4 h-4 text-[#f87171]" /> Hospital Medical Pharmacy
                </div>
                <p className="text-[11px] text-[#9aa898] mt-1">
                  Stock up on First-Aid Kits (+55 Health) and Ayurvedic Energy Tonics for long highway trips.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onBuyMedicine('first_aid')}
                  className="py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[11px] font-bold text-[#111913]"
                >
                  First-Aid · ₹180
                </button>
                <button
                  type="button"
                  onClick={() => onBuyMedicine('tonic')}
                  className="py-2 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-[11px] font-bold text-[#f5f1e6]"
                >
                  Health Tonic · ₹95
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#17241c] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#f5f1e6]">
                  <Ambulance className="w-4 h-4 text-[#fbbf24]" /> 108 Kerala Emergency Ambulance
                </div>
                <p className="text-[11px] text-[#9aa898] mt-1">
                  Take the wheel of the hospital’s parked 108 Ambulance with functional roof siren lights.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onDriveAmbulance();
                  onClose();
                }}
                className="w-full py-2 rounded-lg bg-[#991b1b] hover:bg-[#b91c1c] text-xs font-bold text-white"
              >
                Drive 108 Ambulance
              </button>
            </div>
          </div>

          {/* All 5 Kerala Hospitals Directory */}
          <div className="pt-2 border-t border-white/10">
            <h3 className="text-xs font-bold text-[#d4a24c] mb-2">Enterable Hospitals Across Kerala ({KERALA_HOSPITALS.length})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {KERALA_HOSPITALS.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    onTravelHospital(h.id, h.x, h.z + 10.5, h.name);
                    onClose();
                  }}
                  className={`text-left rounded-lg px-3 py-2 border transition-colors ${
                    h.id === hospital.id
                      ? 'border-[#ef4444]/60 bg-[#25181a]'
                      : 'border-white/10 bg-[#16231b] hover:bg-[#1e3124]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#f5f1e6]">{h.name}</div>
                  <div className="text-[10px] text-[#9aa898] capitalize">{h.districtId} District · Travel to Entrance</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
