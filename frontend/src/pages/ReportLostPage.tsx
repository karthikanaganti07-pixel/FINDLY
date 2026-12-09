import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, FileWarning, Sparkles, Upload, X } from 'lucide-react';
import { api, resolveMediaUrl } from '../lib/api';
import { CampusMap } from '../components/CampusMap';
import { AgentTimeline } from '../components/AgentTimeline';
import { AiDisclaimerBanner, ConfidenceBadge } from '../components/ConfidenceBadge';
import { ClaimVerificationModal } from '../components/ClaimVerificationModal';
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

export const ReportLostPage: React.FC = () => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Electronics');
  const [description, setDescription] = useState('');
  const [locationId, setLocationId] = useState('library');
  const [locationName, setLocationName] = useState('Central Library');
  const [locationDetail, setLocationDetail] = useState('');
  const [lostAt, setLostAt] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [distinctiveFeatures, setDistinctiveFeatures] = useState('');
  const [identifyingCharacteristics, setIdentifyingCharacteristics] = useState('');
  const [contactPreference, setContactPreference] = useState('In-app notification');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [claimMatch, setClaimMatch] = useState<MatchRecord | null>(null);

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
    if (title.trim().length < 3) {
      setError('Item name must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 5) {
      setError('Please enter a detailed description.');
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('category', category);
      form.append('description', description.trim());
      form.append('location_id', locationId);
      form.append('location_name', locationName);
      form.append('location_detail', locationDetail.trim());
      form.append('lost_at', lostAt);
      form.append('color', color.trim());
      form.append('brand', brand.trim());
      form.append('distinctive_features', distinctiveFeatures.trim());
      form.append('identifying_characteristics', identifyingCharacteristics.trim());
      form.append('contact_preference', contactPreference);
      files.forEach((f) => form.append('images', f));

      const res = await api.post<SubmitResponse>('/api/items/lost', form);
      setResult(res);
    } catch (err: any) {
      setError(err.message || 'Failed to submit lost item report.');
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
                Lost Report Logged &amp; AI Matched
              </h1>
              <p className="text-sm text-[#171717]/85 mt-0.5">
                Reported <strong>{result.item.title}</strong> at {result.item.location_name}.{' '}
                {result.matches.length > 0
                  ? `FINDLY surfaced ${result.matches.length} potential match(es)!`
                  : 'No immediate matches exceeded threshold—monitoring incoming reports.'}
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
                setFiles([]);
                setPreviews([]);
              }}
              className="nb-btn nb-btn-white px-4 py-2 text-xs uppercase"
            >
              Report Another
            </button>
            <Link to="/matches" className="nb-btn nb-btn-cobalt px-4 py-2 text-xs uppercase">
              All Matches
            </Link>
          </div>
        </div>

        <AiDisclaimerBanner />

        {result.matches.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#244BFF]" />
              <span>AI Match Recommendations ({result.matches.length})</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.matches.map((m) => (
                <div key={m.id} className="nb-box p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    {m.found_item.image_urls?.[0] && (
                      <img
                        src={resolveMediaUrl(m.found_item.image_urls[0])}
                        alt={m.found_item.title}
                        className="w-16 h-16 object-cover border-2 border-[#171717]"
                      />
                    )}
                    <div>
                      <ConfidenceBadge score={m.confidence_score} />
                      <h3 className="font-display text-sm font-bold text-[#171717] mt-1.5">
                        {m.found_item.title}
                      </h3>
                      <p className="font-mono-tech text-[11px] text-[#171717]/70">
                        {m.found_item.location_name}
                      </p>
                    </div>
                  </div>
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
                  <button
                    type="button"
                    onClick={() => setClaimMatch(m)}
                    className="w-full nb-btn nb-btn-lime py-2.5 text-xs uppercase"
                  >
                    Start Private Ownership Verification
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <AgentTimeline steps={result.agent_timeline} />

        {claimMatch && (
          <ClaimVerificationModal
            match={claimMatch}
            onClose={() => setClaimMatch(null)}
            onCompleted={() => {}}
          />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="nb-box p-6 bg-white">
        <div className="inline-block px-2.5 py-0.5 bg-[#171717] text-[#D5FF3F] font-mono-tech text-[10px] font-bold uppercase mb-2">
          INTAKE PROTOCOL // LOST REPORT
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
          Report a Lost Item
        </h1>
        <p className="text-sm text-[#171717]/75 mt-1">
          Provide visual and contextual clues so FINDLY&apos;s five AI agents immediately scan found inventory.
        </p>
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
            01 // Item Details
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
                placeholder="e.g., Black Samsung Galaxy Smartphone"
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
              Description *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe appearance, case, contents, and where you last had it..."
              className="nb-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Primary Color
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
                Date &amp; Time Lost *
              </label>
              <input
                type="datetime-local"
                required
                value={lostAt}
                onChange={(e) => setLostAt(e.target.value)}
                className="nb-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Distinctive Features
              </label>
              <input
                type="text"
                value={distinctiveFeatures}
                onChange={(e) => setDistinctiveFeatures(e.target.value)}
                placeholder="Stickers, scratches, case type..."
                className="nb-input"
              />
            </div>
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Private Identifying Characteristics (Hidden)
              </label>
              <input
                type="text"
                value={identifyingCharacteristics}
                onChange={(e) => setIdentifyingCharacteristics(e.target.value)}
                placeholder="Lockscreen image, serial digits, initials..."
                className="nb-input"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
              Contact Preference
            </label>
            <select
              value={contactPreference}
              onChange={(e) => setContactPreference(e.target.value)}
              className="nb-input sm:w-80 bg-white"
            >
              <option value="In-app notification">In-app notification (Recommended)</option>
              <option value="Campus email & in-app">Campus email &amp; in-app</option>
              <option value="Campus phone & in-app">Campus phone &amp; in-app</option>
            </select>
          </div>
        </div>

        {/* Photographs */}
        <div className="nb-box p-6 space-y-4">
          <div className="border-b-2 border-[#171717] pb-2">
            <h2 className="font-display text-lg font-bold uppercase flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#244BFF]" />
              <span>02 // Reference Photographs (Up to 5)</span>
            </h2>
            <p className="font-mono-tech text-[11px] text-[#171717]/65 mt-0.5">
              JPG, PNG, WEBP, GIF UP TO 5 MB EACH. PROCESSED BY AG-02 IMAGE INTELLIGENCE.
            </p>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#171717] hover:bg-[#D5FF3F]/25 p-6 cursor-pointer bg-[#F5F0E6] transition-colors">
            <Upload className="w-6 h-6 text-[#244BFF] mb-2" />
            <span className="font-display text-sm font-bold uppercase">
              Click to upload item photographs
            </span>
            <span className="font-mono-tech text-[11px] text-[#171717]/60 mt-0.5">
              SUPPORTS MULTIPLE IMAGES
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
            03 // Last Seen Location
          </h2>
          <CampusMap selectedLocationId={locationId} onSelect={handleLocationSelect} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block font-mono-tech text-[11px] font-bold uppercase mb-1.5">
                Selected Location *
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
                Exact Spot / Room / Floor
              </label>
              <input
                type="text"
                value={locationDetail}
                onChange={(e) => setLocationDetail(e.target.value)}
                placeholder="e.g., 2nd floor quiet table near window"
                className="nb-input"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="nb-btn nb-btn-cobalt px-8 py-4 text-sm uppercase"
          >
            {submitting ? 'RUNNING 5-AGENT MATCHING...' : 'SUBMIT LOST REPORT & FIND MATCHES'}
          </button>
        </div>
      </form>
    </div>
  );
};
