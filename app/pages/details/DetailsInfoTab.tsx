import React from 'react';
import { motion } from 'framer-motion';
import type { SeriesDetails } from '../../types';
import {
  formatCountryLabel,
  formatEnumLabel,
  formatFuzzyDate,
  formatNumber,
} from './helpers';

interface DetailsInfoTabProps {
  data: SeriesDetails;
}

const STATUS_LABELS: Record<string, string> = {
  CURRENT: 'Reading',
  PLANNING: 'Planning',
  COMPLETED: 'Completed',
  DROPPED: 'Dropped',
  PAUSED: 'Paused',
  REPEATING: 'Rereading',
};

export const DetailsInfoTab: React.FC<DetailsInfoTabProps> = ({ data }) => {
  const countryLabel = formatCountryLabel(data.countryOfOrigin);
  const formatLabel = data.format ? formatEnumLabel(data.format) : 'Unknown';
  const formatDisplay = countryLabel ? `${formatLabel} (${countryLabel})` : formatLabel;
  const sourceLabel = data.sourceMaterial ? formatEnumLabel(data.sourceMaterial) : 'Unknown';
  const statusLabel = formatEnumLabel(data.status);
  const startDateLabel = formatFuzzyDate(data.startDate ?? null);
  const averageScoreLabel =
    data.averageScore !== null && data.averageScore !== undefined ? `${data.averageScore}%` : '—';
  const meanScoreLabel =
    data.meanScore !== null && data.meanScore !== undefined ? `${data.meanScore}%` : '—';
  const popularityLabel = formatNumber(data.popularity);
  const favouritesLabel = formatNumber(data.favourites);
  const rankings = (data.rankings ?? []).filter((rank) => rank.allTime).slice(0, 2);
  const displayTags = (data.tags ?? [])
    .filter((tag) => !tag.isMediaSpoiler)
    .sort((a, b) => b.rank - a.rank);
  const topCharacters = (data.characters ?? []).slice(0, 6);
  const topStaff = (data.staffMembers ?? []).slice(0, 6);
  const scoreDistribution = (data.scoreDistribution ?? [])
    .slice()
    .sort((a, b) => a.score - b.score);
  const statusDistribution = data.statusDistribution ?? [];
  const statusTotal = statusDistribution.reduce((sum, item) => sum + item.amount, 0);
  const scoreMax = scoreDistribution.reduce((max, item) => Math.max(max, item.amount), 0);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-5 space-y-4">
          <h3 className="text-base font-bold text-gray-300 uppercase tracking-wider">Overview</h3>
          {rankings.length > 0 && (
            <div className="space-y-2">
              {rankings.map((rank) => (
                <div key={rank.id} className="flex items-center gap-2 text-xs text-gray-300">
                  <span className="text-primary font-bold">#{rank.rank}</span>
                  <span>
                    {rank.context ||
                      (rank.type === 'POPULAR'
                        ? 'Most Popular All Time'
                        : 'Highest Rated All Time')}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4 text-[14px]">
            <div>
              <div className="text-[11px] uppercase text-gray-500">Format</div>
              <div className="text-white font-semibold text-[15px]">{formatDisplay}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-gray-500">Status</div>
              <div className="text-white font-semibold text-[15px]">{statusLabel}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-gray-500">Start Date</div>
              <div className="text-white font-semibold text-[15px]">{startDateLabel}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-gray-500">Average Score</div>
              <div className="text-white font-semibold text-[15px]">{averageScoreLabel}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-gray-500">Mean Score</div>
              <div className="text-white font-semibold text-[15px]">{meanScoreLabel}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-gray-500">Popularity</div>
              <div className="text-white font-semibold text-[15px]">{popularityLabel}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-gray-500">Favorites</div>
              <div className="text-white font-semibold text-[15px]">{favouritesLabel}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-gray-500">Source</div>
              <div className="text-white font-semibold text-[15px]">{sourceLabel}</div>
            </div>
            <div className="col-span-2">
              <div className="text-[11px] uppercase text-gray-500">Genres</div>
              <div className="text-white font-semibold text-[15px]">{data.genres.join(', ')}</div>
            </div>
          </div>
          {data.mediaListEntry?.status && (
            <div className="rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-xs text-gray-300 flex items-center justify-between">
              <span>Your Status</span>
              <span className="text-primary font-bold">
                {STATUS_LABELS[data.mediaListEntry.status] ??
                  formatEnumLabel(data.mediaListEntry.status)}
              </span>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-5 space-y-3">
          <h3 className="text-base font-bold text-gray-300 uppercase tracking-wider">Titles</h3>
          <div className="space-y-3 text-[13px] text-gray-300">
            {data.titles?.romaji && (
              <div>
                <span className="text-gray-500 uppercase tracking-wide text-[11px]">Romaji</span>
                <div className="text-white font-semibold text-[15px]">{data.titles.romaji}</div>
              </div>
            )}
            {data.titles?.english && (
              <div>
                <span className="text-gray-500 uppercase tracking-wide text-[11px]">English</span>
                <div className="text-white font-semibold text-[15px]">{data.titles.english}</div>
              </div>
            )}
            {data.titles?.native && (
              <div>
                <span className="text-gray-500 uppercase tracking-wide text-[11px]">Native</span>
                <div className="text-white font-semibold text-[15px]">{data.titles.native}</div>
              </div>
            )}
            {data.synonyms && data.synonyms.length > 0 && (
              <div>
                <span className="text-gray-500 uppercase tracking-wide text-[11px]">Synonyms</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data.synonyms.map((synonym, index) => (
                    <span
                      key={`${synonym}-${index}`}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/90"
                    >
                      {synonym}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {displayTags.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-5 space-y-3">
            <h3 className="text-base font-bold text-gray-300 uppercase tracking-wider">Tags</h3>
            <div className="space-y-2">
              {displayTags.slice(0, 10).map((tag) => (
                <div key={tag.id} className="space-y-1">
                  <div className="flex items-center justify-between text-sm text-gray-200">
                    <span>{tag.name}</span>
                    <span className="text-primary font-semibold">{tag.rank}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-black/40 overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${tag.rank}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-5 space-y-4">
          <h3 className="text-base font-bold text-gray-300 uppercase tracking-wider">
            Status Distribution
          </h3>
          {statusDistribution.length > 0 ? (
            <div className="space-y-3">
              {statusDistribution.map((item) => {
                const pct = statusTotal > 0 ? Math.round((item.amount / statusTotal) * 100) : 0;
                const colorMap: Record<string, string> = {
                  CURRENT: 'bg-green-500',
                  PLANNING: 'bg-blue-500',
                  COMPLETED: 'bg-purple-500',
                  PAUSED: 'bg-yellow-500',
                  DROPPED: 'bg-red-500',
                  REPEATING: 'bg-emerald-500',
                };
                const barColor = colorMap[item.status] ?? 'bg-gray-500';
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex items-center justify-between text-sm text-gray-200">
                      <span>{formatEnumLabel(item.status)}</span>
                      <span>{formatNumber(item.amount)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                      <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-sm text-gray-500">No status data available.</div>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-5 space-y-4 lg:col-span-2">
          <h3 className="text-base font-bold text-gray-300 uppercase tracking-wider">
            Score Distribution
          </h3>
          {scoreDistribution.length > 0 ? (
            <div className="flex items-end gap-2 h-36">
              {scoreDistribution.map((item) => {
                const height = scoreMax > 0 ? Math.max(8, (item.amount / scoreMax) * 100) : 0;
                const hue = Math.round((item.score / 100) * 120);
                return (
                  <div key={item.score} className="flex flex-col items-center gap-1 flex-1">
                    <div
                      className="w-full rounded-full"
                      style={{
                        height: `${height}%`,
                        backgroundColor: `hsl(${hue}, 70%, 50%)`,
                      }}
                    />
                    <span className="text-[11px] text-gray-400">{item.score}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-sm text-gray-500">No score data available.</div>
          )}
        </div>

        {topCharacters.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-6 space-y-4 lg:col-span-2">
            <h3 className="text-base font-bold text-gray-300 uppercase tracking-wider">Characters</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {topCharacters.map((character) => (
                <div
                  key={character.id}
                  className="flex items-center gap-4 rounded-2xl bg-black/40 border border-white/10 p-4 min-h-[96px]"
                >
                  {character.image ? (
                    <img
                      src={character.image}
                      alt={character.name}
                      className="w-14 h-20 object-cover rounded-xl"
                    />
                  ) : (
                    <div className="w-14 h-20 rounded-xl bg-white/5 flex items-center justify-center text-[10px] text-gray-500">
                      NO IMAGE
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[16px] font-semibold text-white leading-snug break-words">
                      {character.name}
                    </div>
                    {character.role && (
                      <div className="text-[13px] text-gray-400">
                        {formatEnumLabel(character.role)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {topStaff.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-6 space-y-4 lg:col-span-2">
            <h3 className="text-base font-bold text-gray-300 uppercase tracking-wider">Staff</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {topStaff.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center gap-4 rounded-2xl bg-black/40 border border-white/10 p-4 min-h-[96px]"
                >
                  {member.image ? (
                    <img
                      src={member.image}
                      alt={member.name}
                      className="w-14 h-20 object-cover rounded-xl"
                    />
                  ) : (
                    <div className="w-14 h-20 rounded-xl bg-white/5 flex items-center justify-center text-[10px] text-gray-500">
                      NO IMAGE
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[16px] font-semibold text-white leading-snug break-words">
                      {member.name}
                    </div>
                    {member.role && <div className="text-[13px] text-gray-400">{member.role}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default DetailsInfoTab;
