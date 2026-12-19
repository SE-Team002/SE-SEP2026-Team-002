import { useEffect, useState } from 'react';
import { Check, Link2, Loader2, Pencil, Video } from 'lucide-react';
import { mentorshipsApi } from '@/api/mentorships';

interface MeetingLinkFieldProps {
  relationshipId: string;
  meetingLink?: string | null;
  onSaved: (link: string | null) => void;
}

/** The one video-call link the mentor uses for every session with this mentee. */
export default function MeetingLinkField({ relationshipId, meetingLink, onSaved }: MeetingLinkFieldProps) {
  const [editing, setEditing] = useState(!meetingLink);
  const [value, setValue] = useState(meetingLink || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setValue(meetingLink || '');
    setEditing(!meetingLink);
    setError('');
  }, [relationshipId, meetingLink]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const link = value.trim();
    if (link && !/^https:\/\/\S+$/i.test(link)) {
      setError('Enter a full https:// link, e.g. https://meet.google.com/abc-defg-hij.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await mentorshipsApi.setMeetingLink(relationshipId, link || null);
      onSaved(res.meeting_link ?? null);
      setEditing(!res.meeting_link);
    } catch (err: unknown) {
      const e2 = err as { response?: { data?: { message?: string } }; message?: string };
      setError(e2?.response?.data?.message || e2?.message || 'Could not save the meeting link.');
    } finally {
      setSaving(false);
    }
  }

  if (!editing && meetingLink) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-black/70 dark:text-white/70">
          <Video size={13} /> Meeting link
        </span>
        <a
          href={meetingLink}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 max-w-full truncate text-emerald-600 dark:text-emerald-400 hover:underline"
        >
          {meetingLink}
        </a>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="btn-secondary py-1 px-2.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Pencil size={11} /> Edit
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-1.5">
      <label
        htmlFor={`meeting-link-${relationshipId}`}
        className="text-xs font-semibold text-black/70 dark:text-white/70 flex items-center gap-1.5"
      >
        <Link2 size={13} /> Meeting link
        <span className="font-normal text-black/45 dark:text-white/45">
          · used for every session with this mentee
        </span>
      </label>
      <div className="flex gap-2">
        <input
          id={`meeting-link-${relationshipId}`}
          type="url"
          inputMode="url"
          maxLength={500}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a Google Meet / Zoom / Teams link"
          className="input flex-1 min-w-0 text-xs py-2"
        />
        <button
          type="submit"
          disabled={saving || (!value.trim() && !meetingLink)}
          className="btn-primary py-2 px-3 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
          {value.trim() || !meetingLink ? 'Save' : 'Remove'}
        </button>
        {meetingLink && (
          <button
            type="button"
            onClick={() => {
              setValue(meetingLink);
              setEditing(false);
              setError('');
            }}
            className="btn-secondary py-2 px-3 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
        )}
      </div>
      {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}
