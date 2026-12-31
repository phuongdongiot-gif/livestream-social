import type { Meta, StoryObj } from '@storybook/react';
import { Activity, ShieldCheck } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from './accordion';
import { Badge } from './badge';
import { GlassCard } from './card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';

const meta: Meta = {
  title: 'Design System/Radix Controls',
  tags: ['autodocs'],
};

export default meta;

export const FloatingInspectionAccordion: StoryObj = {
  render: () => (
    <GlassCard variant="strong" className="max-w-sm px-5 py-2">
      <Accordion type="single" collapsible defaultValue="ai">
        <AccordionItem value="ai">
          <AccordionTrigger>Thông số kiểm định AI</AccordionTrigger>
          <AccordionContent className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5" /> Độ tin cậy AI
              </span>
              <strong className="tabular-nums text-slate-950">95.0%</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-600">
                <Activity className="h-3.5 w-3.5" /> Cảnh báo hậu kiểm
              </span>
              <Badge variant="signal">AI Alert</Badge>
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="rules">
          <AccordionTrigger>Thông tin thể lệ</AccordionTrigger>
          <AccordionContent className="text-xs text-slate-600">
            Tối thiểu 90 phút/phiên, tối đa 03 phiên hợp lệ/ngày (UTC+7).
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </GlassCard>
  ),
};

export const FrostedSelect: StoryObj = {
  render: () => (
    <div className="max-w-xs">
      <Select defaultValue="ALL">
        <SelectTrigger>
          <SelectValue placeholder="Chọn trạng thái" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
          <SelectItem value="APPROVED">Hợp lệ</SelectItem>
          <SelectItem value="NEEDS_REVIEW">Chờ duyệt</SelectItem>
          <SelectItem value="REJECTED">Từ chối</SelectItem>
        </SelectContent>
      </Select>
    </div>
  ),
};
