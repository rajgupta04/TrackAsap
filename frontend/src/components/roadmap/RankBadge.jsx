import { Shield } from 'lucide-react';
import { getRankByXP, getNextRank } from '../../data/roadmapData';

export default function RankBadge({ xp }) {
  const rank = getRankByXP(xp);
  const next = getNextRank(xp);
  const progress = next ? (xp - rank.minXP) / (next.minXP - rank.minXP) : 1;
  const hint = next ? (next.minXP - xp) + ' XP to ' + next.title : 'Max rank';
  return (
    <span className="map-rank" title={hint}>
      <Shield size={20} fill="#155249" />
      <span>{rank.title}<span className="rank-line"><i style={{ transform: 'scaleX(' + progress + ')' }} /></span></span>
    </span>
  );
}
