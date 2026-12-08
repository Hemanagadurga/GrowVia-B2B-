import { type FormEvent, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react';
import type {
  BusinessAvailabilityStatus,
  BusinessOperatingConfig,
  DailyOperatingHours,
  DayOfWeekKey,
  SpecialHolidayDate,
} from '../../../types/businessProfile';
import {
  AVAILABILITY_STATUS_LABELS,
  DAY_OF_WEEK_LABELS,
  DAY_OF_WEEK_ORDER,
} from '../businessProfileModulesService';

interface OperatingScheduleSectionProps {
  operating: BusinessOperatingConfig;
  onSaveOperating: (
    input: Omit<BusinessOperatingConfig, 'business_profile_id' | 'owner_id' | 'updated_at'>
  ) => Promise<{ ok: boolean; errorMessage: string | null }>;
}

const AVAILABILITY_OPTIONS: readonly BusinessAvailabilityStatus[] = [
  'accepting_orders',
  'temporarily_unavailable',
  'seasonal',
  'closed',
];

export function OperatingScheduleSection({
  operating,
  onSaveOperating,
}: OperatingScheduleSectionProps) {
  const [dailyHours, setDailyHours] = useState<DailyOperatingHours[]>(
    operating.daily_hours
  );
  const [weeklyHolidays, setWeeklyHolidays] = useState<DayOfWeekKey[]>(
    operating.weekly_holidays
  );
  const [specialHolidays, setSpecialHolidays] = useState<SpecialHolidayDate[]>(
    operating.special_holidays
  );
  const [temporaryClosureActive, setTemporaryClosureActive] = useState(
    operating.temporary_closure_active
  );
  const [temporaryClosureReason, setTemporaryClosureReason] = useState(
    operating.temporary_closure_reason ?? ''
  );
  const [temporaryClosureUntil, setTemporaryClosureUntil] = useState(
    operating.temporary_closure_until ?? ''
  );
  const [availabilityStatus, setAvailabilityStatus] =
    useState<BusinessAvailabilityStatus>(operating.availability_status);
  const [vacationModeEnabled, setVacationModeEnabled] = useState(
    operating.vacation_mode_enabled
  );
  const [vacationStartDate, setVacationStartDate] = useState(
    operating.vacation_start_date ?? ''
  );
  const [vacationEndDate, setVacationEndDate] = useState(
    operating.vacation_end_date ?? ''
  );
  const [vacationMessage, setVacationMessage] = useState(
    operating.vacation_message ?? ''
  );

  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayLabel, setNewHolidayLabel] = useState('');
  const [newHolidayClosed, setNewHolidayClosed] = useState(true);
  const [newHolidayNote, setNewHolidayNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setDailyHours(operating.daily_hours);
    setWeeklyHolidays(operating.weekly_holidays);
    setSpecialHolidays(operating.special_holidays);
    setTemporaryClosureActive(operating.temporary_closure_active);
    setTemporaryClosureReason(operating.temporary_closure_reason ?? '');
    setTemporaryClosureUntil(operating.temporary_closure_until ?? '');
    setAvailabilityStatus(operating.availability_status);
    setVacationModeEnabled(operating.vacation_mode_enabled);
    setVacationStartDate(operating.vacation_start_date ?? '');
    setVacationEndDate(operating.vacation_end_date ?? '');
    setVacationMessage(operating.vacation_message ?? '');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [operating]);

  function updateDayHours(
    day: DayOfWeekKey,
    patch: Partial<DailyOperatingHours>
  ) {
    setDailyHours((prev) =>
      prev.map((entry) => (entry.day === day ? { ...entry, ...patch } : entry))
    );
    if (patch.is_open === false && !weeklyHolidays.includes(day)) {
      setWeeklyHolidays((prev) => [...prev, day]);
    } else if (patch.is_open === true && weeklyHolidays.includes(day)) {
      setWeeklyHolidays((prev) => prev.filter((item) => item !== day));
    }
  }

  function toggleWeeklyHoliday(day: DayOfWeekKey) {
    const isCurrentlyHoliday = weeklyHolidays.includes(day);
    setWeeklyHolidays((prev) =>
      isCurrentlyHoliday ? prev.filter((d) => d !== day) : [...prev, day]
    );
    setDailyHours((prev) =>
      prev.map((entry) =>
        entry.day === day ? { ...entry, is_open: isCurrentlyHoliday } : entry
      )
    );
  }

  function addSpecialHoliday() {
    setErrorMsg(null);
    if (!newHolidayDate || !newHolidayLabel.trim()) {
      setErrorMsg('Provide both a date and label for a special holiday.');
      return;
    }

    const item: SpecialHolidayDate = {
      id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: newHolidayDate,
      label: newHolidayLabel.trim(),
      is_closed: newHolidayClosed,
      note: newHolidayNote.trim() || null,
    };

    setSpecialHolidays((prev) =>
      [...prev, item].sort((a, b) => a.date.localeCompare(b.date))
    );
    setNewHolidayDate('');
    setNewHolidayLabel('');
    setNewHolidayClosed(true);
    setNewHolidayNote('');
  }

  function removeSpecialHoliday(id: string) {
    setSpecialHolidays((prev) => prev.filter((h) => h.id !== id));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (vacationModeEnabled) {
      if (!vacationStartDate || !vacationEndDate) {
        setErrorMsg(
          'Scheduled vacation mode requires both a start date and end date.'
        );
        return;
      }
      if (vacationEndDate < vacationStartDate) {
        setErrorMsg('Vacation end date cannot be earlier than the start date.');
        return;
      }
    }

    setSaving(true);
    const res = await onSaveOperating({
      daily_hours: dailyHours,
      weekly_holidays: weeklyHolidays,
      special_holidays: specialHolidays,
      temporary_closure_active: temporaryClosureActive,
      temporary_closure_reason: temporaryClosureReason.trim() || null,
      temporary_closure_until: temporaryClosureUntil || null,
      availability_status: availabilityStatus,
      vacation_mode_enabled: vacationModeEnabled,
      vacation_start_date: vacationStartDate || null,
      vacation_end_date: vacationEndDate || null,
      vacation_message: vacationMessage.trim() || null,
    });
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(
        res.errorMessage ?? 'Unable to save operating hours and availability.'
      );
      return;
    }

    setSuccessMsg('Operating hours, holidays, and availability updated.');
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-slate-900">
          Operating Information &amp; Business Availability
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          Configure daily business hours, weekly holidays, special holiday dates,
          temporary closures, order availability state, and scheduled vacation mode.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{errorMsg}</p>
          </div>
        </div>
      )}

      {!errorMsg && successMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p>{successMsg}</p>
          </div>
        </div>
      )}

      {/* Availability & Vacation Mode */}
      <div className="space-y-4 border-t border-slate-200 pt-5">
        <h4 className="text-sm font-semibold text-slate-900">
          01. Business availability &amp; scheduled vacation
        </h4>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {AVAILABILITY_OPTIONS.map((statusOption) => {
            const selected = availabilityStatus === statusOption;
            return (
              <button
                key={statusOption}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={saving}
                onClick={() => setAvailabilityStatus(statusOption)}
                className={`flex min-h-[44px] items-center justify-between rounded-lg border px-4 py-2.5 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  selected
                    ? 'border-emerald-700 bg-emerald-50/70 text-emerald-950 font-semibold'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span>{AVAILABILITY_STATUS_LABELS[statusOption]}</span>
                {selected && <span className="text-emerald-700">Selected</span>}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-900">
            <input
              type="checkbox"
              checked={vacationModeEnabled}
              onChange={(e) => setVacationModeEnabled(e.target.checked)}
              disabled={saving}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Schedule vacation mode</span>
          </label>

          {vacationModeEnabled && (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="vac-start"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Vacation start date
                </label>
                <input
                  id="vac-start"
                  type="date"
                  value={vacationStartDate}
                  onChange={(e) => setVacationStartDate(e.target.value)}
                  disabled={saving}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vac-end"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Vacation end date
                </label>
                <input
                  id="vac-end"
                  type="date"
                  value={vacationEndDate}
                  onChange={(e) => setVacationEndDate(e.target.value)}
                  disabled={saving}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="vac-msg"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Vacation notice (optional)
                </label>
                <input
                  id="vac-msg"
                  type="text"
                  value={vacationMessage}
                  onChange={(e) => setVacationMessage(e.target.value)}
                  disabled={saving}
                  placeholder="e.g., Annual inventory audit — dispatch resumes Monday."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-900">
            <input
              type="checkbox"
              checked={temporaryClosureActive}
              onChange={(e) => setTemporaryClosureActive(e.target.checked)}
              disabled={saving}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Mark temporary closure notice</span>
          </label>

          {temporaryClosureActive && (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="closure-reason"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Temporary closure reason
                </label>
                <input
                  id="closure-reason"
                  type="text"
                  value={temporaryClosureReason}
                  onChange={(e) => setTemporaryClosureReason(e.target.value)}
                  disabled={saving}
                  placeholder="e.g., Warehouse relocation"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="closure-until"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Expected reopen date (optional)
                </label>
                <input
                  id="closure-until"
                  type="date"
                  value={temporaryClosureUntil}
                  onChange={(e) => setTemporaryClosureUntil(e.target.value)}
                  disabled={saving}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Daily Operating Hours & Weekly Holidays */}
      <div className="space-y-4 border-t border-slate-200 pt-5">
        <h4 className="text-sm font-semibold text-slate-900">
          02. Daily operating hours &amp; weekly holidays
        </h4>

        <div className="flex flex-wrap gap-2">
          {DAY_OF_WEEK_ORDER.map((day) => {
            const isHoliday = weeklyHolidays.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={isHoliday}
                disabled={saving}
                onClick={() => toggleWeeklyHoliday(day)}
                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isHoliday
                    ? 'border-amber-600 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {DAY_OF_WEEK_LABELS[day]} {isHoliday ? '· Weekly holiday' : ''}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {dailyHours.map((entry) => (
            <div
              key={entry.day}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3 min-w-[160px]">
                <input
                  id={`day-open-${entry.day}`}
                  type="checkbox"
                  checked={entry.is_open}
                  onChange={(e) =>
                    updateDayHours(entry.day, { is_open: e.target.checked })
                  }
                  disabled={saving}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <label
                  htmlFor={`day-open-${entry.day}`}
                  className="text-xs font-semibold text-slate-900"
                >
                  {DAY_OF_WEEK_LABELS[entry.day]}
                </label>
              </div>

              {entry.is_open ? (
                <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                  <input
                    type="time"
                    aria-label={`${DAY_OF_WEEK_LABELS[entry.day]} opening time`}
                    value={entry.open_time}
                    onChange={(e) =>
                      updateDayHours(entry.day, { open_time: e.target.value })
                    }
                    disabled={saving}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                  />
                  <span>to</span>
                  <input
                    type="time"
                    aria-label={`${DAY_OF_WEEK_LABELS[entry.day]} closing time`}
                    value={entry.close_time}
                    onChange={(e) =>
                      updateDayHours(entry.day, { close_time: e.target.value })
                    }
                    disabled={saving}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                  />
                </div>
              ) : (
                <span className="text-xs text-slate-500">Closed (weekly holiday)</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Special Holiday Dates */}
      <div className="space-y-3 border-t border-slate-200 pt-5">
        <h4 className="text-sm font-semibold text-slate-900">
          03. Special holiday dates
        </h4>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="date"
            aria-label="Special holiday date"
            value={newHolidayDate}
            onChange={(e) => setNewHolidayDate(e.target.value)}
            disabled={saving}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums"
          />
          <input
            type="text"
            aria-label="Special holiday label"
            value={newHolidayLabel}
            onChange={(e) => setNewHolidayLabel(e.target.value)}
            disabled={saving}
            placeholder="Holiday name"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
          <input
            type="text"
            aria-label="Special holiday note"
            value={newHolidayNote}
            onChange={(e) => setNewHolidayNote(e.target.value)}
            disabled={saving}
            placeholder="Optional note"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
          <button
            type="button"
            onClick={addSpecialHoliday}
            disabled={saving}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add holiday</span>
          </button>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={newHolidayClosed}
            onChange={(e) => setNewHolidayClosed(e.target.checked)}
            disabled={saving}
            className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
          />
          <span>Closed all day on this special holiday</span>
        </label>

        {specialHolidays.length > 0 && (
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {specialHolidays.map((h) => (
              <li
                key={h.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 tabular-nums">
                    {h.date} · {h.label}
                  </p>
                  <p className="text-xs text-slate-600">
                    {h.is_closed ? 'Closed' : 'Modified hours'}
                    {h.note ? ` · ${h.note}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeSpecialHoliday(h.id)}
                  disabled={saving}
                  className="flex min-h-[34px] items-center gap-1 rounded-md px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-end border-t border-slate-200 pt-4">
        <button
          type="submit"
          disabled={saving}
          className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{saving ? 'Saving schedule...' : 'Save operating & availability'}</span>
        </button>
      </div>
    </form>
  );
}
