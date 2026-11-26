import React, { useMemo, useState } from 'react';
import {
  Clock,
  Eye,
  MapPin,
  Radio,
  Ticket,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import {
  KERALA_RAILWAY_STATIONS,
  KERALA_TRAINS,
  calculateTrainTicketFare,
  getStationArrivals,
} from '../../shared/railway';
import type {
  HudSnapshot,
  PlayerSaveData,
  RemotePlayerState,
  TrainRuntimeState,
} from '../../shared/types';

interface RailwayModalProps {
  player: PlayerSaveData;
  hud: HudSnapshot;
  trains: TrainRuntimeState[];
  remotePlayers: RemotePlayerState[];
  initialStationId?: string | null;
  onClose: () => void;
  onBoardTrain: (trainId: string, coachIndex: number, seatIndex: number | null) => void;
  onAlightTrain: (force?: boolean) => void;
  onToggleTrainView: () => void;
  onBookTicket: (
    fromStationId: string,
    toStationId: string,
    trainId: string,
    trainName: string,
    fare: number
  ) => void;
  onGoToStation: (stationId: string) => void;
  onMeetFriendsAtStation: (stationId: string, stationName: string) => void;
}

export const RailwayModal: React.FC<RailwayModalProps> = ({
  player,
  hud,
  trains,
  remotePlayers,
  initialStationId,
  onClose,
  onBoardTrain,
  onAlightTrain,
  onToggleTrainView,
  onBookTicket,
  onGoToStation,
  onMeetFriendsAtStation,
}) => {
  const [tab, setTab] = useState<'trains' | 'tickets' | 'stations'>('trains');
  const [selectedStationId, setSelectedStationId] = useState<string>(
    initialStationId || hud.nearStationId || 'stn_thrissur'
  );
  const [fromStationId, setFromStationId] = useState<string>(
    initialStationId || hud.nearStationId || 'stn_thrissur'
  );
  const [toStationId, setToStationId] = useState<string>(
    (initialStationId || hud.nearStationId) === 'stn_ernakulam' ? 'stn_tvm' : 'stn_ernakulam'
  );
  const [selectedTrainType, setSelectedTrainType] = useState<'express' | 'passenger'>('express');
  const [coachChoice, setCoachChoice] = useState<number>(1);
  const [seatChoice, setSeatChoice] = useState<number | null>(0);

  const selectedStation = useMemo(
    () => KERALA_RAILWAY_STATIONS.find((s) => s.id === selectedStationId) ?? KERALA_RAILWAY_STATIONS[6],
    [selectedStationId]
  );

  const arrivals = useMemo(
    () => getStationArrivals(selectedStation.id, trains),
    [selectedStation.id, trains]
  );

  const fare = useMemo(
    () => calculateTrainTicketFare(fromStationId, toStationId, selectedTrainType),
    [fromStationId, toStationId, selectedTrainType]
  );

  const matchingTrain = useMemo(
    () => KERALA_TRAINS.find((t) => t.type === selectedTrainType) ?? KERALA_TRAINS[0],
    [selectedTrainType]
  );

  const tickets = player.trainTickets ?? [];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-black/70">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#215732] border border-[#d4a24c]/40 flex items-center justify-center shrink-0">
              <TrainFront className="w-5 h-5 text-[#facc15]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#f5f1e6] truncate">
                Kerala Railways — 14-District Live Train Network
              </h2>
              <p className="text-xs text-[#aeb8ac] truncate">
                Synchronized passenger & express trains · Walk-in coaches · Balance: ₹
                {Math.round(player.money).toLocaleString()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close railway station hub"
            className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-white/10 flex flex-wrap items-center gap-2 bg-[#0e1711]">
          <button
            type="button"
            onClick={() => setTab('trains')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'trains' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <TrainFront className="w-3.5 h-3.5" /> Live Trains & Board ({trains.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('tickets')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'tickets' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" /> Ticket Counter ({tickets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('stations')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'stations' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> 14 Stations & Schedules
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto village-scroll flex-1 space-y-4">
          {tab === 'trains' && (
            <>
              {/* Seating & Coach Preference */}
              <div className="rounded-xl border border-[#d4a24c]/25 bg-[#17241c] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#d4a24c]">Compartment & Seat Selection</div>
                  <div className="text-[11px] text-[#aeb8ac]">
                    Sit by a panoramic window or walk down the coach corridor with friends. Press [V] onboard for Inside / Outside views.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCoachChoice(c)}
                        className={`px-2.5 py-1 rounded text-xs font-bold ${
                          coachChoice === c ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#0f1913] text-[#d8e0d6]'
                        }`}
                      >
                        Coach S{c}
                      </button>
                    ))}
                  </div>
                  <select
                    aria-label="Choose train seat"
                    value={seatChoice === null ? 'aisle' : String(seatChoice)}
                    onChange={(e) => setSeatChoice(e.target.value === 'aisle' ? null : Number(e.target.value))}
                    className="rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-2.5 py-1 text-xs text-[#f5f1e6]"
                  >
                    <option value="0">Seat 1 (Left Window)</option>
                    <option value="1">Seat 2 (Right Window)</option>
                    <option value="2">Seat 3 (Left Window)</option>
                    <option value="3">Seat 4 (Right Window)</option>
                    <option value="4">Seat 5 (Left Window)</option>
                    <option value="5">Seat 6 (Right Window)</option>
                    <option value="aisle">Stand & Walk Corridor</option>
                  </select>
                </div>
              </div>

              {/* Live Running Trains */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {trains.map((t) => {
                  const isOnThisTrain = hud.onTrainId === t.id;
                  const friendsOnTrain = remotePlayers.filter((rp) => rp.trainId === t.id);
                  const maxCoach = Math.max(1, t.coaches.length - 1);
                  const targetCoach = Math.min(coachChoice, maxCoach);

                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                        isOnThisTrain
                          ? 'border-[#facc15] bg-[#1b2e21]'
                          : 'border-white/10 bg-[#16231b]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-[#0f1913] text-[#facc15]">
                                {t.number}
                              </span>
                              <span className="text-sm font-bold text-[#f5f1e6]">{t.name}</span>
                            </div>
                            <div className="text-[11px] text-[#9aa898] mt-0.5">
                              {t.direction === 1
                                ? 'Southbound (Kasaragod → Thiruvananthapuram)'
                                : 'Northbound (Thiruvananthapuram → Kasaragod)'}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                              t.phase === 'boarding'
                                ? 'bg-[#166534] text-[#86efac]'
                                : 'bg-[#1e3a5f] text-[#93c5fd]'
                            }`}
                          >
                            {t.phase === 'boarding' ? 'Boarding' : `${t.speedKmh} km/h`}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#0f1913] p-2.5 text-xs">
                          <div>
                            <div className="text-[10px] text-[#8a9889]">Status / Current</div>
                            <div className="font-semibold text-[#f5f1e6] truncate">
                              {t.currentStationName ?? 'En Route'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#8a9889]">Next Station</div>
                            <div className="font-semibold text-[#d4a24c] truncate">
                              {t.nextStationName} {t.etaSec > 0 ? `(${t.etaSec}s)` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#aeb8ac]">
                          <span>
                            Doors:{' '}
                            <strong className={t.doorsOpen ? 'text-[#4ade80]' : 'text-[#fbbf24]'}>
                              {t.doorsOpen ? 'Open at Platform' : 'Closed (Moving)'}
                            </strong>
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-[#38bdf8]" />
                            {friendsOnTrain.length > 0
                              ? `${friendsOnTrain.map((f) => f.username).join(', ')} onboard`
                              : `${maxCoach} Walk-In Coaches`}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {isOnThisTrain ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onToggleTrainView();
                                onClose();
                              }}
                              className="flex-1 py-2 px-3 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-bold text-[#f5f1e6] flex items-center justify-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {hud.trainInsideView ? 'Outside View' : 'Inside Compartment'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onAlightTrain(true);
                                onClose();
                              }}
                              className="py-2 px-3 rounded-lg bg-[#991b1b] hover:bg-[#b91c1c] text-xs font-bold text-white"
                            >
                              Alight Train
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onBoardTrain(t.id, targetCoach, seatChoice);
                              onClose();
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <TrainFront className="w-3.5 h-3.5" /> Board {t.name} (Coach S{targetCoach})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'tickets' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Ticket Booking Counter */}
              <div className="rounded-xl border border-[#d4a24c]/30 bg-[#16231b] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#f5f1e6] flex items-center gap-1.5">
                    <Ticket className="w-4 h-4 text-[#d4a24c]" /> Kerala Rail Ticket Counter
                  </h3>
                  <span className="font-mono-num text-sm font-bold text-[#d4a24c]">₹{fare}</span>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] text-[#aeb8ac] mb-1">Departure Station</label>
                    <select
                      aria-label="Departure station"
                      value={fromStationId}
                      onChange={(e) => setFromStationId(e.target.value)}
                      className="w-full rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-xs text-[#f5f1e6]"
                    >
                      {KERALA_RAILWAY_STATIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          [{s.code}] {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#aeb8ac] mb-1">Destination Station</label>
                    <select
                      aria-label="Destination station"
                      value={toStationId}
                      onChange={(e) => setToStationId(e.target.value)}
                      className="w-full rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-xs text-[#f5f1e6]"
                    >
                      {KERALA_RAILWAY_STATIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          [{s.code}] {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#aeb8ac] mb-1">Train Service</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['express', '16629 Malabar Express'],
                          ['passenger', '56301 Vande Kerala'],
                        ] as const
                      ).map(([typeKey, label]) => (
                        <button
                          key={typeKey}
                          type="button"
                          onClick={() => setSelectedTrainType(typeKey)}
                          className={`py-2 px-2.5 rounded-lg text-xs font-semibold border ${
                            selectedTrainType === typeKey
                              ? 'bg-[#215732] border-[#4ade80] text-[#f5f1e6]'
                              : 'bg-[#0f1913] border-white/10 text-[#aeb8ac]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={fromStationId === toStationId}
                  onClick={() =>
                    onBookTicket(
                      fromStationId,
                      toStationId,
                      matchingTrain.id,
                      `${matchingTrain.number} ${matchingTrain.name}`,
                      fare
                    )
                  }
                  className="w-full py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] disabled:opacity-45 text-[#111913] text-xs font-bold"
                >
                  {fromStationId === toStationId
                    ? 'Select two different stations'
                    : `Buy Virtual Ticket · ₹${fare}`}
                </button>
              </div>

              {/* My Purchased Tickets */}
              <div className="rounded-xl border border-white/10 bg-[#16231b] p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-[#d4a24c]">My Rail Tickets ({tickets.length})</h3>
                {tickets.length === 0 ? (
                  <p className="text-xs text-[#9aa898]">
                    No tickets booked yet. Purchase a ticket on the left to plan your Kerala rail journey across all 14 districts!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[260px] overflow-y-auto village-scroll pr-1">
                    {tickets.map((tk) => (
                      <div
                        key={tk.id}
                        className="rounded-lg border border-[#d4a24c]/25 bg-[#0f1913] p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#f5f1e6] truncate">
                            {tk.fromStationName} → {tk.toStationName}
                          </div>
                          <div className="text-[11px] text-[#9aa898] truncate">
                            {tk.trainName} · Coach S{tk.coachIndex} · Seat {tk.seatNumber} · ₹{tk.fare}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onGoToStation(tk.fromStationId);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded bg-[#215732] hover:bg-[#2a6d3f] text-[11px] font-semibold text-[#f5f1e6] shrink-0"
                        >
                          Platform
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'stations' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 14-Station Directory */}
              <div className="space-y-1.5 max-h-[360px] overflow-y-auto village-scroll pr-1">
                {KERALA_RAILWAY_STATIONS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStationId(st.id)}
                    className={`w-full text-left rounded-lg px-3 py-2 border transition-colors ${
                      selectedStation.id === st.id
                        ? 'bg-[#215732] border-[#d4a24c] text-[#f5f1e6]'
                        : 'bg-[#16231b] border-white/10 text-[#d8e0d6] hover:bg-[#1e3124]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{st.name}</span>
                      <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0f1913] text-[#facc15]">
                        {st.code}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#aeb8ac] capitalize">{st.districtId} District</div>
                  </button>
                ))}
              </div>

              {/* Live Arrival Board & Station Actions */}
              <div className="md:col-span-2 rounded-xl border border-[#d4a24c]/30 bg-[#16231b] p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-base font-bold text-[#f5f1e6] flex items-center gap-2">
                        <span>{selectedStation.name}</span>
                        <span className="font-mono-num text-xs px-2 py-0.5 rounded bg-[#facc15] text-[#111913] font-bold">
                          {selectedStation.code}
                        </span>
                      </div>
                      <div className="text-xs text-[#aeb8ac] capitalize">
                        {selectedStation.districtId} District · Platforms 1 & 2 · Ticket Counter & Waiting Room
                      </div>
                    </div>
                  </div>

                  {/* Digital Arrival/Departure Board */}
                  <div className="rounded-xl border border-white/10 bg-[#0b120e] p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#facc15] uppercase tracking-wider">
                      <span className="flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5" /> Live Arrival & Departure Board
                      </span>
                      <span>Platform</span>
                    </div>
                    {arrivals.map((entry) => (
                      <div
                        key={entry.trainId}
                        className="rounded-lg bg-[#142018] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#f5f1e6]">
                            {entry.trainNumber} {entry.trainName}
                          </div>
                          <div className="text-[11px] text-[#9aa898]">{entry.directionLabel}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              entry.status === 'BOARDING NOW'
                                ? 'bg-[#166534] text-[#86efac]'
                                : entry.status === 'ARRIVING'
                                ? 'bg-[#854d0e] text-[#fef08a]'
                                : 'bg-[#1e3a5f] text-[#bfdbfe]'
                            }`}
                          >
                            {entry.status === 'BOARDING NOW' ? 'BOARDING NOW' : `ETA ${entry.etaSec}s`}
                          </span>
                          <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-[#0f1913] text-[#d4a24c]">
                            PF {entry.platform}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onGoToStation(selectedStation.id);
                      onClose();
                    }}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5" /> Go to Station Platform
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onMeetFriendsAtStation(selectedStation.id, selectedStation.name);
                      onClose();
                    }}
                    className="py-2.5 px-4 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-[#f5f1e6] text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5" /> Meet Friends Here
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
