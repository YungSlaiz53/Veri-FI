import { useState } from 'react';
import { Compass, Grid, Swords } from 'lucide-react';
import { ExploreAndCategories } from './ExploreAndCategories';
import { MyBetsView } from './MyBetsView';

export function ChallengeArenaView({
  initialSection = 'explore',
}: {
  initialSection?: 'explore' | 'categories' | 'my_bets';
}) {
  const [section, setSection] = useState<'explore' | 'categories' | 'my_bets'>(initialSection);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-violet-300">Secondary Feature · Peer-to-Peer Escrow</p>
          <h1 className="text-xl font-bold text-white">Challenge Arena</h1>
          <p className="text-xs text-slate-400">
            Create 1-on-1 social challenges across Sports, Location, Truth or Dare, Movie Predictions, and Custom (Other) rules, share challenge invite links, and settle via App Wallet escrow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSection('explore')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'explore'
                ? 'bg-violet-600 text-white'
                : 'bg-[#07080D] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Challenge Lobby
          </button>
          <button
            type="button"
            onClick={() => setSection('categories')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'categories'
                ? 'bg-violet-600 text-white'
                : 'bg-[#07080D] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Categories
          </button>
          <button
            type="button"
            onClick={() => setSection('my_bets')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'my_bets'
                ? 'bg-violet-600 text-white'
                : 'bg-[#07080D] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            My P2P Bets
          </button>
        </div>
      </div>

      {section === 'explore' && <ExploreAndCategories initialView="explore" />}
      {section === 'categories' && <ExploreAndCategories initialView="categories" />}
      {section === 'my_bets' && <MyBetsView />}
    </div>
  );
}
