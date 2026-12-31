import type { Meta, StoryObj } from '@storybook/react';
import { Calendar, Flame, Sparkles, Trophy } from 'lucide-react';

const meta: Meta = {
  title: 'Design System/Dual Brand Themes',
  tags: ['autodocs'],
};

export default meta;

export const ContestantPopPalette: StoryObj = {
  render: () => (
    <div className="theme-contestant rounded-3xl p-6 space-y-4">
      <h3 className="text-lg font-black uppercase text-[#4E1313]">
        Contestant Portal — Vibrant Wuffi Pop
      </h3>
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="pop-card-marigold rounded-[24px] p-4 space-y-2">
          <Trophy className="h-5 w-5" />
          <p className="text-xl font-black">Marigold</p>
          <p className="text-xs font-bold opacity-80">#FFA928 • Hero &amp; Hạng 1</p>
        </div>
        <div className="pop-card-pink rounded-[24px] p-4 space-y-2">
          <Sparkles className="h-5 w-5" />
          <p className="text-xl font-black">Pop Pink</p>
          <p className="text-xs font-bold opacity-80">#FF9EC9 • TikTok &amp; Hạng 2</p>
        </div>
        <div className="pop-card-aqua rounded-[24px] p-4 space-y-2">
          <Flame className="h-5 w-5" />
          <p className="text-xl font-black">Sky Aqua</p>
          <p className="text-xs font-bold opacity-80">#9CE2EB • Facebook &amp; Hạng 3</p>
        </div>
        <div className="pop-card-espresso rounded-[24px] p-4 space-y-2">
          <Flame className="h-5 w-5 text-[#FFA928]" />
          <p className="text-xl font-black">Espresso</p>
          <p className="text-xs font-bold opacity-80">#4E1313 • CTA &amp; Dock</p>
        </div>
      </div>
    </div>
  ),
};

export const AdminPastelBentoPalette: StoryObj = {
  render: () => (
    <div className="theme-admin rounded-3xl p-6 space-y-4">
      <h3 className="text-lg font-bold text-[#111318]">
        Admin Dashboard — Airy Pastel Bento
      </h3>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { bg: 'bg-[#D7D9FF]', title: 'Lavender Session', date: '30/12' },
          { bg: 'bg-[#C8E7FC]', title: 'Sky Session', date: '29/12' },
          { bg: 'bg-[#D9F7C6]', title: 'Mint Session', date: '28/12' },
        ].map((card) => (
          <div key={card.title} className={`${card.bg} rounded-[22px] p-4 space-y-3`}>
            <p className="text-sm font-extrabold text-[#111318]">{card.title}</p>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111318]">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#111318] text-white">
                <Calendar className="h-3 w-3" />
              </span>
              {card.date}
            </div>
          </div>
        ))}
      </div>
    </div>
  ),
};
