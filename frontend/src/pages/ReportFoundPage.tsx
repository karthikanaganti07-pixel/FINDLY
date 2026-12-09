import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, FileWarning, Lock, Sparkles, Upload, X } from 'lucide-react';
import { api } from '../lib/api';
import { CampusMap } from '../components/CampusMap';
import { AgentTimeline } from '../components/AgentTimeline';
import { ConfidenceBadge } from '../components/ConfidenceBadge';
import {
  ITEM_CATEGORIES,
  type AgentTimelineStep,
  type CampusLocation,
  type ItemReport,
  type MatchRecord,
} from '../types';

interface SubmitResponse {
  item: ItemReport;
  matches: MatchRecord[];
  agent_timeline: AgentTimelineStep[];
}

export const ReportFoundPage: React.FC = () => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Electronics');
  const [description, setDescription] = useState('');
  const [locationId, setLocationId] = useState('library');
  const [locationName, setLocationName] = useState('Central Library');
  const [locationDetail, setLocationDetail] = useState('');
  const [foundAt, setFoundAt] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [distinctiveCharacteristics, setDistinctiveCharacteristics] = useState('');
  const [storageLocation, setStorageLocation] = useState('Campus Lost & Found Central Desk');
  const [finderContact, setFinderContact] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    for (const f of selected) {
      if (!allowed.includes(f.type)) {
        setError(`Unsupported image type for ${f.name}. Use JPG, PNG, WebP, or GIF.`);
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        setError(`${f.name} exceeds 5 MB upload limit.`);
        return;
      }
    }
    setError('');
    const merged = [...files, ...selected].slice(0, 5);
    setFiles(merged);
    setPreviews(merged.map((f) => URL.createObjectURL(f)));
  };

  const removeFile = (idx: number) => {
    const next = files.filter((_, i) => i !== idx);
    setFiles(next);
    setPreviews(next.map((f) => URL.createObjectURL(f)));
  };

  const handleLocationSelect = (loc: CampusLocation) => {
    setLocationId(loc.id);
    setLocationName(loc.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('category', category);
      form.append('description', description.trim());
      form.append('location_id', locationId);
      form.append('location_name', locationName);
      form.append('location_detail', locationDetail.trim());
      form.append('found_at', foundAt);
      form.append('color', color.trim());
      form.append('brand', brand.trim());
      form.append('distinctive_characteristics', distinctiveCharacteristics.trim());
      form.append('storage_location', storageLocation.trim());
      form.append('finder_contact', finderContact.trim());
      files.forEach((f) => form.append('images', f));

      const res = await api.post<SubmitResponse>('/api/items/found', form);
      setResult(res);
    } catch (err: any) {
      setError(err.message || 'Failed to submit found item report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-[#D5FF3F] border-2 border-[#171717] shadow-[5px_5px_0px_#171717] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#171717] text-[#D5FF3F] border-2 border-[#171717] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold uppercase text-[#171717]">
                Found Item Indexed &amp; Sealed Privately
              </h1>
              <p className="text-sm text-[#171717]/85 mt-0.5">
                Logged <strong>{result.item.title}</strong>.{' '}
                {result.matches.length > 0
                  ? `FINDLY located ${result.matches.length} potential owner report(s) and dispatched alerts.`
                  : 'No lost reports matched yet; indexed for real-time incoming reports.'}
              </p>
            </div>
          </div>
          <div className="flex gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setTitle('');
                setDescription('');
                setDistinctiveCharacteristics('');
                setFiles([]);
                setPreviews([]);
              }}
              className="nb-btn nb-btn-white px-4 py-2 text-xs uppercase"
            >
              Submit Another
            </button>
            <Link to="/matches" className="nb-btn nb-btn-cobalt px-4 py-2 text-xs uppercase">
              View Matches
            </Link>
          </div>
        </div>

        {result.matches.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#244BFF]" />
              <span>Matched Lost Reports ({result.matches.length})</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.matches.map((m) => (
                <div key={m.id} className="nb-box p-5 space-y-2.5">
                  <ConfidenceBadge score={m.confidence_score} />
                  <h3 className="font-display text-sm font-bold text-[#171717]">{m.lost_item.title}</h3>
                  <p className="text-xs text-[#171717]/80">{m.lost_item.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {m.matching_factors.map((f, i) => (
                      <span
                        key={i}
                        className="font-mono-tech text-[10px] font-bold px-2 py-0.5 bg-[#F5F0E6] border border-[#171717]"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <AgentTimeline steps={result.agent_timeline} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="nb-box p-6 bg-white">
        <div className="inline-block px-2.5 py-0.5 bg-[#244BFF] text-white font-mono-tech text-[10px] font-bold uppercase mb-2">
          INTAKE PROTOCOL // FOUND REPORT
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
          Report a Found Item
        </h1>
        <p className="text-sm text-[#171717]/75 mt-1">
          Private verification traits &amp; finder contact stay sealed—powering AG-04 anti-fraud ownership verification.
        </p>
      </div>

      <div className="flex items-start gap-3 p-4 bg-[#D5FF3F] border-2 border-[#171717] shadow-[4px_4px_0px_#171717] text-xs text-[#171717]">
        <Lock className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <strong className="font-display uppercase">Privacy Seal Active:</strong> Distinctive
          characteristics and finder contact details are hidden from public listings and only used by
          AG-04 &amp; Administrators.
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-[#171717] text-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-xs font-bold flex items-center gap-2">
          <FileWarning className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="nb-box p-6 space-y-5">
          <h2 className="font-display text-lg font-bold uppercase border-b-2 border-[#171717] pb-2">
            01 // Found Item Summary
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Black Samsung Phone Found in Library"
                className="nb-input"
              />
            </div>
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="nb-input bg-white"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
              Public Description *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="General appearance (keep secret stickers or card numbers in the sealed field below)..."
              className="nb-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Color
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g., Black, Blue"
                className="nb-input"
              />
            </div>
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Brand / Make
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Samsung, Apple"
                className="nb-input"
              />
            </div>
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Date &amp; Time Found *
              </label>
              <input
                type="datetime-local"
                required
                value={foundAt}
                onChange={(e) => setFoundAt(e.target.value)}
                className="nb-input"
              />
            </div>
          </div>

          <div className="p-4 bg-[#F5F0E6] border-2 border-[#171717]">
            <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5 flex items-center gap-1.5 text-[#244BFF]">
              <Lock className="w-3.5 h-3.5" />
              <span>Sealed Private Characteristics (Verification Challenge Source)</span>
            </label>
            <textarea
              rows={2}
              value={distinctiveCharacteristics}
              onChange={(e) => setDistinctiveCharacteristics(e.target.value)}
              placeholder="e.g., Mountain wallpaper on lockscreen, hexagonal sticker inside case, initials MP..."
              className="nb-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Current Safe Storage Location *
              </label>
              <input
                type="text"
                required
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                placeholder="e.g., Central Library Security Desk"
                className="nb-input"
              />
            </div>
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Finder Contact (Optional &amp; Private)
              </label>
              <input
                type="text"
                value={finderContact}
                onChange={(e) => setFinderContact(e.target.value)}
                placeholder="Email or campus extension"
                className="nb-input"
              />
            </div>
          </div>
        </div>

        {/* Upload */}
        <div className="nb-box p-6 space-y-4">
          <h2 className="font-display text-lg font-bold uppercase border-b-2 border-[#171717] pb-2 flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#244BFF]" />
            <span>02 // Found Item Photograph(s)</span>
          </h2>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#171717] hover:bg-[#D5FF3F]/25 p-6 cursor-pointer bg-[#F5F0E6] transition-colors">
            <Upload className="w-6 h-6 text-[#244BFF] mb-2" />
            <span className="font-display text-sm font-bold uppercase">Click to upload photo(s)</span>
            <span className="font-mono-tech text-[11px] text-[#171717]/60 mt-0.5">
              JPG, PNG, WEBP, GIF UP TO 5 MB
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {previews.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {previews.map((src, idx) => (
                <div
                  key={idx}
                  className="relative w-24 h-24 border-2 border-[#171717] shadow-[3px_3px_0px_#171717]"
                >
                  <img src={src} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-[#171717] text-[#D5FF3F] border-2 border-[#171717] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Location */}
        <div className="nb-box p-6 space-y-4">
          <h2 className="font-display text-lg font-bold uppercase border-b-2 border-[#171717] pb-2">
            03 // Where Was It Found?
          </h2>
          <CampusMap selectedLocationId={locationId} onSelect={handleLocationSelect} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Campus Location *
              </label>
              <input
                type="text"
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="nb-input"
              />
            </div>
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Exact Spot / Room
              </label>
              <input
                type="text"
                value={locationDetail}
                onChange={(e) => setLocationDetail(e.target.value)}
                placeholder="e.g., Desk 14, East Entrance"
                className="nb-input"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="nb-btn nb-btn-lime px-8 py-4 text-sm uppercase"
          >
            {submitting ? 'ANALYZING & MATCHING...' : 'SUBMIT FOUND REPORT & NOTIFY OWNER'}
          </button>
        </div>
      </form>
    </div>
  );
};
