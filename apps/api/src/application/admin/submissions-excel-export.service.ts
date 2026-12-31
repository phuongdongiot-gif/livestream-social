import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import {
  DEFAULT_CONTEST_NAME,
  DEFAULT_DURATION_AWARD_VND,
  DEFAULT_REWARD_PER_SESSION_VND,
  DEFAULT_TOTAL_PRIZE_POOL_VND,
  SubmissionDto,
  SubmissionStatus,
} from 'shared';

export interface ExcelExportContestOptions {
  contestName?: string;
  rewardPerSessionVnd?: number;
  totalPrizePoolVnd?: number;
  durationAwardVnd?: number;
}

const STATUS_LABELS: Record<string, string> = {
  [SubmissionStatus.LINK_SUBMITTED]: 'Đã nộp link (chờ ảnh)',
  [SubmissionStatus.APPROVED]: 'Hợp lệ',
  [SubmissionStatus.NEEDS_REVIEW]: 'Chờ duyệt',
  [SubmissionStatus.REJECTED]: 'Từ chối',
  [SubmissionStatus.PENDING_AI]: 'Chờ AI chấm',
};

const PLATFORM_LABELS: Record<string, string> = {
  TIKTOK: 'TikTok Live',
  FACEBOOK: 'Facebook Live',
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
};

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF334155' } },
  left: { style: 'thin', color: { argb: 'FF334155' } },
  bottom: { style: 'medium', color: { argb: 'FF111318' } },
  right: { style: 'thin', color: { argb: 'FF334155' } },
};

@Injectable()
export class SubmissionsExcelExportService {
  async buildWorkbookBuffer(
    records: SubmissionDto[],
    options?: ExcelExportContestOptions,
  ): Promise<Buffer> {
    const resolved: Required<ExcelExportContestOptions> = {
      contestName: options?.contestName || DEFAULT_CONTEST_NAME,
      rewardPerSessionVnd:
        options?.rewardPerSessionVnd ?? DEFAULT_REWARD_PER_SESSION_VND,
      totalPrizePoolVnd:
        options?.totalPrizePoolVnd ?? DEFAULT_TOTAL_PRIZE_POOL_VND,
      durationAwardVnd:
        options?.durationAwardVnd ?? DEFAULT_DURATION_AWARD_VND,
    };

    const workbook = new ExcelJS.Workbook();
    workbook.creator = resolved.contestName;
    workbook.created = new Date();
    workbook.modified = new Date();

    this.buildSubmissionsSheet(workbook, records, resolved);
    this.buildLeaderboardSheet(workbook, records, resolved);
    this.buildAwardsSheet(workbook, records, resolved);

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  private buildSubmissionsSheet(
    workbook: ExcelJS.Workbook,
    records: SubmissionDto[],
    options: Required<ExcelExportContestOptions>,
  ): void {
    const sheet = workbook.addWorksheet('Danh sách bài nộp', {
      views: [{ state: 'frozen', ySplit: 7, showGridLines: true }],
      pageSetup: {
        orientation: 'landscape',
        paperSize: 9, // A4
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });

    const totalCount = records.length;
    const approvedRecords = records.filter(
      (r) => r.status === SubmissionStatus.APPROVED,
    );
    const approvedCount = approvedRecords.length;
    const needsReviewCount = records.filter(
      (r) => r.status === SubmissionStatus.NEEDS_REVIEW,
    ).length;
    const rejectedCount = records.filter(
      (r) => r.status === SubmissionStatus.REJECTED,
    ).length;
    const approvalRate =
      totalCount > 0 ? Math.round((approvedCount / totalCount) * 100) : 0;
    const totalApprovedViews = approvedRecords.reduce(
      (sum, r) => sum + r.viewsCount,
      0,
    );
    const totalApprovedScore = approvedRecords.reduce(
      (sum, r) => sum + this.computeScore(r),
      0,
    );
    const totalDisbursedVnd = approvedCount * options.rewardPerSessionVnd;
    const remainingPoolVnd = Math.max(
      0,
      options.totalPrizePoolVnd - totalDisbursedVnd,
    );

    // 1. Title Banner (Row 1)
    sheet.mergeCells('A1:S1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = `BÁO CÁO TỔNG HỢP BÀI NỘP — ${options.contestName.toUpperCase()}`;
    titleCell.font = {
      name: 'Arial',
      size: 14,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF111318' },
    };
    titleCell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
      indent: 1,
    };
    sheet.getRow(1).height = 36;

    // 2. Metadata Subtitle (Row 2)
    sheet.mergeCells('A2:S2');
    const metaCell = sheet.getCell('A2');
    metaCell.value = `Ngày xuất: ${this.formatVnDateTime(new Date().toISOString())} (UTC+7)   •   Định mức: ${options.rewardPerSessionVnd.toLocaleString('vi-VN')}đ/phiên   •   Tổng bản ghi: ${totalCount}   •   Hợp lệ: ${approvedCount} (${approvalRate}%)   •   Chờ duyệt: ${needsReviewCount}   •   Từ chối: ${rejectedCount}`;
    metaCell.font = {
      name: 'Arial',
      size: 9.5,
      italic: true,
      color: { argb: 'FF475569' },
    };
    metaCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F5F9' },
    };
    metaCell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
      indent: 1,
    };
    sheet.getRow(2).height = 22;

    sheet.getRow(3).height = 8;

    // 3. Pastel KPI Summary Strip matching Dashboard (Rows 4-5)
    const kpiBlocks: Array<{
      rangeLabel: string;
      rangeValue: string;
      label: string;
      value: number;
      numFmt: string;
      bg: string;
      fg: string;
    }> = [
      {
        rangeLabel: 'A4:C4',
        rangeValue: 'A5:C5',
        label: 'TỔNG PHIÊN NỘP',
        value: totalCount,
        numFmt: '#,##0',
        bg: 'FFD7D9FF',
        fg: 'FF141628',
      },
      {
        rangeLabel: 'D4:F4',
        rangeValue: 'D5:F5',
        label: `PHIÊN HỢP LỆ (${approvalRate}%)`,
        value: approvedCount,
        numFmt: '#,##0',
        bg: 'FFD9F7C6',
        fg: 'FF162914',
      },
      {
        rangeLabel: 'G4:I4',
        rangeValue: 'G5:I5',
        label: 'TỔNG LƯỢT XEM HỢP LỆ',
        value: totalApprovedViews,
        numFmt: '#,##0',
        bg: 'FFC8E7FC',
        fg: 'FF102231',
      },
      {
        rangeLabel: 'J4:L4',
        rangeValue: 'J5:L5',
        label: 'TỔNG ĐIỂM QUY ĐỔI',
        value: totalApprovedScore,
        numFmt: '#,##0',
        bg: 'FFFFE5B4',
        fg: 'FF4E1313',
      },
      {
        rangeLabel: 'M4:O4',
        rangeValue: 'M5:O5',
        label: `GIẢI NGÂN (${options.rewardPerSessionVnd.toLocaleString('vi-VN')}đ/PHIÊN)`,
        value: totalDisbursedVnd,
        numFmt: '#,##0 "₫"',
        bg: 'FFDCFCE7',
        fg: 'FF14532D',
      },
      {
        rangeLabel: 'P4:S4',
        rangeValue: 'P5:S5',
        label: `QUỸ CÒN LẠI / ${options.totalPrizePoolVnd.toLocaleString('vi-VN')}đ`,
        value: remainingPoolVnd,
        numFmt: '#,##0 "₫"',
        bg: 'FFFEF3C7',
        fg: 'FF78350F',
      },
    ];

    sheet.getRow(4).height = 18;
    sheet.getRow(5).height = 28;
    for (const kpi of kpiBlocks) {
      sheet.mergeCells(kpi.rangeLabel);
      sheet.mergeCells(kpi.rangeValue);
      const topLeftLabel = kpi.rangeLabel.split(':')[0];
      const topLeftVal = kpi.rangeValue.split(':')[0];

      const lblCell = sheet.getCell(topLeftLabel);
      lblCell.value = kpi.label;
      lblCell.font = {
        name: 'Arial',
        size: 8.5,
        bold: true,
        color: { argb: kpi.fg },
      };
      lblCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: kpi.bg },
      };
      lblCell.alignment = { vertical: 'bottom', horizontal: 'center' };

      const valCell = sheet.getCell(topLeftVal);
      valCell.value = kpi.value;
      valCell.numFmt = kpi.numFmt;
      valCell.font = {
        name: 'Arial',
        size: 14,
        bold: true,
        color: { argb: kpi.fg },
      };
      valCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: kpi.bg },
      };
      valCell.alignment = { vertical: 'middle', horizontal: 'center' };
    }

    sheet.getRow(6).height = 10;

    // 4. Column definitions & Table Header (Row 7)
    const columns = [
      { header: 'STT', width: 7 },
      { header: 'Họ tên thí sinh', width: 24 },
      { header: 'Số điện thoại', width: 15 },
      { header: 'Mã NV', width: 12 },
      { header: 'Nền tảng', width: 15 },
      { header: 'Link kênh LIVE', width: 17 },
      { header: 'Thời lượng (phút)', width: 17 },
      { header: 'Lượt xem', width: 14 },
      { header: 'Tương tác', width: 14 },
      { header: 'Điểm quy đổi', width: 16 },
      { header: 'Thưởng phiên (VNĐ)', width: 18 },
      { header: 'Độ tin cậy AI', width: 14 },
      { header: 'Nghi ngờ sửa ảnh', width: 17 },
      { header: 'Content / #Hashtag dự án', width: 22 },
      { header: 'Trạng thái', width: 15 },
      { header: 'Lý do từ chối / Ghi chú', width: 34 },
      { header: 'Kết thúc LIVE (UTC+7)', width: 20 },
      { header: 'Thời gian nộp (UTC+7)', width: 20 },
      { header: 'Người duyệt', width: 22 },
    ];

    columns.forEach((col, i) => {
      sheet.getColumn(i + 1).width = col.width;
    });

    const headerRow = sheet.getRow(7);
    headerRow.height = 30;
    columns.forEach((col, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = col.header;
      cell.font = {
        name: 'Arial',
        size: 10,
        bold: true,
        color: { argb: 'FFFFFFFF' },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF111318' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center',
        wrapText: true,
      };
      cell.border = HEADER_BORDER;
    });

    sheet.autoFilter = 'A7:S7';

    // 5. Data Rows (starting Row 8)
    const startRow = 8;
    records.forEach((r, idx) => {
      const rowNum = startRow + idx;
      const row = sheet.getRow(rowNum);
      row.height = 25;

      const isStriped = idx % 2 === 1;
      const baseFill: ExcelJS.Fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isStriped ? 'FFF8FAFC' : 'FFFFFFFF' },
      };

      const score = this.computeScore(r);
      const rewardVnd =
        r.status === SubmissionStatus.APPROVED
          ? options.rewardPerSessionVnd
          : 0;
      const safeUrl = this.getSafeHttpUrl(r.channelUrl);

      const values: Array<ExcelJS.CellValue> = [
        idx + 1,
        this.safeText(r.user?.fullName ?? ''),
        this.safeText(r.user?.phone ?? ''),
        this.safeText(r.user?.employeeCode ?? ''),
        PLATFORM_LABELS[r.platform] ?? r.platform,
        safeUrl
          ? { text: 'Mở link LIVE', hyperlink: safeUrl, tooltip: safeUrl }
          : this.safeText(r.channelUrl),
        r.durationMinutes,
        r.viewsCount,
        r.interactionsCount,
        score,
        rewardVnd,
        r.aiConfidence,
        r.tamperingScore,
        r.hasProjectBranding ? 'Có' : 'Không',
        STATUS_LABELS[r.status] ?? r.status,
        this.safeText(r.rejectionReason ?? ''),
        r.liveEndedAt ? this.formatVnDateTime(r.liveEndedAt) : 'Chưa nộp ảnh',
        this.formatVnDateTime(r.submittedAt),
        this.safeText(r.reviewedBy?.fullName ?? ''),
      ];

      values.forEach((val, colIdx) => {
        const cell = row.getCell(colIdx + 1);
        cell.value = val;
        cell.font = {
          name: 'Arial',
          size: 9.5,
          color: { argb: 'FF0F172A' },
        };
        cell.fill = baseFill;
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      });

      // Specific column styling
      row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(2).font = {
        name: 'Arial',
        size: 9.5,
        bold: true,
        color: { argb: 'FF111318' },
      };

      // Phone number as strict Text so leading '0' never disappears
      const phoneCell = row.getCell(3);
      phoneCell.numFmt = '@';
      phoneCell.alignment = { vertical: 'middle', horizontal: 'center' };

      row.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };

      // Platform pastel badge
      const platCell = row.getCell(5);
      platCell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (r.platform === 'TIKTOK') {
        platCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFDE2EB' },
        };
        platCell.font = {
          name: 'Arial',
          size: 9.5,
          bold: true,
          color: { argb: 'FF9D174D' },
        };
      } else {
        platCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFDBEAFE' },
        };
        platCell.font = {
          name: 'Arial',
          size: 9.5,
          bold: true,
          color: { argb: 'FF1D4ED8' },
        };
      }

      // Clickable Hyperlink
      const linkCell = row.getCell(6);
      linkCell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (safeUrl) {
        linkCell.font = {
          name: 'Arial',
          size: 9.5,
          underline: true,
          color: { argb: 'FF2563EB' },
        };
      }

      // Numeric formatted columns (Duration, Views, Interactions, Score)
      for (const cIdx of [7, 8, 9, 10]) {
        const c = row.getCell(cIdx);
        c.numFmt = '#,##0';
        c.alignment = { vertical: 'middle', horizontal: 'right' };
      }
      row.getCell(10).font = {
        name: 'Arial',
        size: 9.5,
        bold: true,
        color: { argb: score > 0 ? 'FF111318' : 'FF94A3B8' },
      };

      // Reward (VND) column
      const rewardCell = row.getCell(11);
      rewardCell.numFmt = '#,##0 "₫"';
      rewardCell.alignment = { vertical: 'middle', horizontal: 'right' };
      rewardCell.font = {
        name: 'Arial',
        size: 9.5,
        bold: rewardVnd > 0,
        color: { argb: rewardVnd > 0 ? 'FF15803D' : 'FF94A3B8' },
      };

      // AI Confidence & Tampering %
      const confCell = row.getCell(12);
      confCell.numFmt = '0%';
      confCell.alignment = { vertical: 'middle', horizontal: 'center' };

      const tampCell = row.getCell(13);
      tampCell.numFmt = '0%';
      tampCell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (r.tamperingScore > 0.6) {
        tampCell.font = {
          name: 'Arial',
          size: 9.5,
          bold: true,
          color: { argb: 'FFB91C1C' },
        };
      }

      // Project Branding
      const brandCell = row.getCell(14);
      brandCell.alignment = { vertical: 'middle', horizontal: 'center' };
      brandCell.font = {
        name: 'Arial',
        size: 9.5,
        bold: true,
        color: { argb: r.hasProjectBranding ? 'FF166534' : 'FFB45309' },
      };

      // Status pastel badge
      const statusCell = row.getCell(15);
      statusCell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (r.status === SubmissionStatus.APPROVED) {
        statusCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFD9F7C6' },
        };
        statusCell.font = {
          name: 'Arial',
          size: 9.5,
          bold: true,
          color: { argb: 'FF166534' },
        };
      } else if (r.status === SubmissionStatus.NEEDS_REVIEW) {
        statusCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFEF3C7' },
        };
        statusCell.font = {
          name: 'Arial',
          size: 9.5,
          bold: true,
          color: { argb: 'FF92400E' },
        };
      } else {
        statusCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFEE2E2' },
        };
        statusCell.font = {
          name: 'Arial',
          size: 9.5,
          bold: true,
          color: { argb: 'FFB91C1C' },
        };
      }

      row.getCell(16).alignment = {
        vertical: 'middle',
        horizontal: 'left',
        wrapText: true,
      };
      row.getCell(17).alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell(18).alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // 6. Totals Row with live Excel =SUM() formulas
    const endRow = startRow + records.length - 1;
    const totalRowNum = startRow + records.length;
    const totalRow = sheet.getRow(totalRowNum);
    totalRow.height = 28;
    sheet.mergeCells(`A${totalRowNum}:F${totalRowNum}`);

    for (let colIdx = 1; colIdx <= 19; colIdx++) {
      const c = totalRow.getCell(colIdx);
      c.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF1F5F9' },
      };
      c.font = {
        name: 'Arial',
        size: 10,
        bold: true,
        color: { argb: 'FF111318' },
      };
      c.border = {
        top: { style: 'medium', color: { argb: 'FF111318' } },
        bottom: { style: 'medium', color: { argb: 'FF111318' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    }

    totalRow.getCell(1).value = `TỔNG CỘNG (${records.length} bài nộp)`;
    totalRow.getCell(1).alignment = {
      vertical: 'middle',
      horizontal: 'right',
    };

    if (records.length > 0) {
      const sumCols: Array<[number, string, string]> = [
        [7, 'G', '#,##0'],
        [8, 'H', '#,##0'],
        [9, 'I', '#,##0'],
        [10, 'J', '#,##0'],
        [11, 'K', '#,##0 "₫"'],
      ];
      for (const [colIdx, letter, fmt] of sumCols) {
        const cell = totalRow.getCell(colIdx);
        cell.value = { formula: `SUM(${letter}${startRow}:${letter}${endRow})` };
        cell.numFmt = fmt;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    }
  }

  private buildLeaderboardSheet(
    workbook: ExcelJS.Workbook,
    records: SubmissionDto[],
    options: Required<ExcelExportContestOptions>,
  ): void {
    const sheet = workbook.addWorksheet('Bảng xếp hạng', {
      views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
      pageSetup: {
        orientation: 'landscape',
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });

    // Aggregate approved submissions by user
    const map = new Map<
      string,
      {
        fullName: string;
        phone: string;
        employeeCode: string;
        sessions: number;
        duration: number;
        views: number;
        interactions: number;
        score: number;
      }
    >();

    for (const r of records) {
      if (r.status !== SubmissionStatus.APPROVED) continue;
      const prev = map.get(r.userId) ?? {
        fullName: r.user?.fullName ?? 'Thí sinh',
        phone: r.user?.phone ?? '',
        employeeCode: r.user?.employeeCode ?? '',
        sessions: 0,
        duration: 0,
        views: 0,
        interactions: 0,
        score: 0,
      };
      prev.sessions += 1;
      prev.duration += r.durationMinutes;
      prev.views += r.viewsCount;
      prev.interactions += r.interactionsCount;
      prev.score += this.computeScore(r);
      map.set(r.userId, prev);
    }

    const ranking = Array.from(map.values()).sort(
      (a, b) => b.score - a.score || b.views - a.views,
    );

    sheet.mergeCells('A1:J1');
    const title = sheet.getCell('A1');
    title.value = `BẢNG XẾP HẠNG & ĐỐI SOÁT TIỀN THƯỞNG (${options.rewardPerSessionVnd.toLocaleString('vi-VN')}đ/PHIÊN HỢP LỆ)`;
    title.font = {
      name: 'Arial',
      size: 13,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    title.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF111318' },
    };
    title.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    sheet.getRow(1).height = 34;

    sheet.mergeCells('A2:J2');
    const sub = sheet.getCell('A2');
    sub.value = `Thưởng phiên = Số phiên hợp lệ × ${options.rewardPerSessionVnd.toLocaleString('vi-VN')}đ   •   Điểm quy đổi = Lượt xem + (Tương tác × 5) + (Phiên × 500)`;
    sub.font = {
      name: 'Arial',
      size: 9.5,
      italic: true,
      color: { argb: 'FF475569' },
    };
    sub.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F5F9' },
    };
    sub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    sheet.getRow(2).height = 22;
    sheet.getRow(3).height = 8;

    const cols = [
      { header: 'Hạng', width: 10 },
      { header: 'Họ tên thí sinh', width: 26 },
      { header: 'Số điện thoại', width: 16 },
      { header: 'Mã NV', width: 14 },
      { header: 'Số phiên hợp lệ', width: 17 },
      { header: 'Tổng thời lượng (phút)', width: 22 },
      { header: 'Tổng lượt xem', width: 16 },
      { header: 'Tổng tương tác', width: 16 },
      { header: 'Tổng điểm quy đổi', width: 20 },
      { header: 'Tổng thưởng phiên (VNĐ)', width: 22 },
    ];

    cols.forEach((c, i) => {
      sheet.getColumn(i + 1).width = c.width;
    });

    const headerRow = sheet.getRow(4);
    headerRow.height = 28;
    cols.forEach((c, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = c.header;
      cell.font = {
        name: 'Arial',
        size: 10,
        bold: true,
        color: { argb: 'FFFFFFFF' },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF111318' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = HEADER_BORDER;
    });

    sheet.autoFilter = 'A4:J4';

    const medalFills = ['FFFFE5B4', 'FFFDE2EB', 'FFC8E7FC'];
    const startRow = 5;

    ranking.forEach((entry, idx) => {
      const row = sheet.getRow(startRow + idx);
      row.height = 25;
      const isTop3 = idx < 3;
      const bg = isTop3
        ? medalFills[idx]
        : idx % 2 === 1
          ? 'FFF8FAFC'
          : 'FFFFFFFF';

      const vals = [
        `#${idx + 1}`,
        this.safeText(entry.fullName),
        this.safeText(entry.phone),
        this.safeText(entry.employeeCode),
        entry.sessions,
        entry.duration,
        entry.views,
        entry.interactions,
        entry.score,
        entry.sessions * options.rewardPerSessionVnd,
      ];

      vals.forEach((v, ci) => {
        const cell = row.getCell(ci + 1);
        cell.value = v;
        cell.font = {
          name: 'Arial',
          size: 9.5,
          bold: isTop3 || ci === 0 || ci === 1 || ci === 8 || ci === 9,
          color: { argb: ci === 9 ? 'FF15803D' : 'FF111318' },
        };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: bg },
        };
        cell.border = THIN_BORDER;
        cell.alignment = {
          vertical: 'middle',
          horizontal:
            ci === 1 ? 'left' : ci >= 4 ? 'right' : 'center',
        };
        if (ci === 2) cell.numFmt = '@';
        if (ci >= 4 && ci <= 8) cell.numFmt = '#,##0';
        if (ci === 9) cell.numFmt = '#,##0 "₫"';
      });
    });

    if (ranking.length > 0) {
      const endRow = startRow + ranking.length - 1;
      const totalRowNum = startRow + ranking.length;
      const totalRow = sheet.getRow(totalRowNum);
      totalRow.height = 28;
      sheet.mergeCells(`A${totalRowNum}:D${totalRowNum}`);

      for (let i = 1; i <= 10; i++) {
        const cell = totalRow.getCell(i);
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF1F5F9' },
        };
        cell.font = {
          name: 'Arial',
          size: 10,
          bold: true,
          color: { argb: 'FF111318' },
        };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF111318' } },
          bottom: { style: 'medium', color: { argb: 'FF111318' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };
      }

      totalRow.getCell(1).value = `TỔNG CỘNG (${ranking.length} thí sinh)`;
      totalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'right' };

      const sumCols: Array<[number, string, string]> = [
        [5, 'E', '#,##0'],
        [6, 'F', '#,##0'],
        [7, 'G', '#,##0'],
        [8, 'H', '#,##0'],
        [9, 'I', '#,##0'],
        [10, 'J', '#,##0 "₫"'],
      ];
      for (const [colIdx, letter, fmt] of sumCols) {
        const cell = totalRow.getCell(colIdx);
        cell.value = { formula: `SUM(${letter}${startRow}:${letter}${endRow})` };
        cell.numFmt = fmt;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    }
  }

  private buildAwardsSheet(
    workbook: ExcelJS.Workbook,
    records: SubmissionDto[],
    options: Required<ExcelExportContestOptions>,
  ): void {
    const sheet = workbook.addWorksheet('Giải Thời lượng & Số lượng', {
      views: [{ showGridLines: true }],
      pageSetup: {
        orientation: 'landscape',
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });

    const map = new Map<
      string,
      {
        fullName: string;
        phone: string;
        employeeCode: string;
        sessions: number;
        durationMinutes: number;
        views: number;
        interactions: number;
        score: number;
      }
    >();

    for (const r of records) {
      if (r.status !== SubmissionStatus.APPROVED) continue;
      const prev = map.get(r.userId) ?? {
        fullName: r.user?.fullName ?? 'Thí sinh',
        phone: r.user?.phone ?? '',
        employeeCode: r.user?.employeeCode ?? '',
        sessions: 0,
        durationMinutes: 0,
        views: 0,
        interactions: 0,
        score: 0,
      };
      prev.sessions += 1;
      prev.durationMinutes += r.durationMinutes;
      prev.views += r.viewsCount;
      prev.interactions += r.interactionsCount;
      prev.score += this.computeScore(r);
      map.set(r.userId, prev);
    }

    const entries = Array.from(map.values());
    const byDuration = [...entries].sort(
      (a, b) =>
        b.durationMinutes - a.durationMinutes ||
        b.sessions - a.sessions ||
        b.score - a.score,
    );
    const bySessions = [...entries].sort(
      (a, b) =>
        b.sessions - a.sessions ||
        b.durationMinutes - a.durationMinutes ||
        b.score - a.score,
    );

    const colWidths = [10, 26, 16, 14, 18, 18, 16, 18];
    colWidths.forEach((w, idx) => {
      sheet.getColumn(idx + 1).width = w;
    });

    sheet.mergeCells('A1:H1');
    const title = sheet.getCell('A1');
    title.value =
      'BẢNG XẾP HẠNG GIẢI THỜI LƯỢNG LIVE & GIẢI SỐ LƯỢNG PHIÊN (CHỈ TÍNH PHIÊN HỢP LỆ)';
    title.font = {
      name: 'Arial',
      size: 13,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    title.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF111318' },
    };
    title.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    sheet.getRow(1).height = 34;

    const medalFills = ['FFFFE5B4', 'FFFDE2EB', 'FFC8E7FC'];

    const renderAwardTable = (
      startRowIdx: number,
      sectionTitle: string,
      bannerBg: string,
      bannerFg: string,
      headers: string[],
      rows: typeof entries,
      highlightColIndex: number,
    ): number => {
      sheet.mergeCells(`A${startRowIdx}:H${startRowIdx}`);
      const secCell = sheet.getCell(`A${startRowIdx}`);
      secCell.value = sectionTitle;
      secCell.font = {
        name: 'Arial',
        size: 11,
        bold: true,
        color: { argb: bannerFg },
      };
      secCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: bannerBg },
      };
      secCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      sheet.getRow(startRowIdx).height = 26;

      const headerRowNum = startRowIdx + 1;
      const headerRow = sheet.getRow(headerRowNum);
      headerRow.height = 26;
      headers.forEach((h, i) => {
        const cell = headerRow.getCell(i + 1);
        cell.value = h;
        cell.font = {
          name: 'Arial',
          size: 9.5,
          bold: true,
          color: { argb: 'FFFFFFFF' },
        };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF1E293B' },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = HEADER_BORDER;
      });

      const dataStart = headerRowNum + 1;
      rows.forEach((entry, idx) => {
        const row = sheet.getRow(dataStart + idx);
        row.height = 24;
        const isTop3 = idx < 3;
        const bg = isTop3
          ? medalFills[idx]
          : idx % 2 === 1
            ? 'FFF8FAFC'
            : 'FFFFFFFF';

        const hours = Number((entry.durationMinutes / 60).toFixed(2));
        const vals = [
          `#${idx + 1}`,
          this.safeText(entry.fullName),
          this.safeText(entry.phone),
          this.safeText(entry.employeeCode),
          hours,
          entry.durationMinutes,
          entry.sessions,
          entry.views,
        ];

        vals.forEach((v, ci) => {
          const cell = row.getCell(ci + 1);
          cell.value = v;
          cell.font = {
            name: 'Arial',
            size: 9.5,
            bold: isTop3 || ci === 0 || ci === 1 || ci === highlightColIndex,
            color: { argb: 'FF111318' },
          };
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: bg },
          };
          cell.border = THIN_BORDER;
          cell.alignment = {
            vertical: 'middle',
            horizontal: ci === 1 ? 'left' : ci >= 4 ? 'right' : 'center',
          };
          if (ci === 2) cell.numFmt = '@';
          if (ci === 4) cell.numFmt = '#,##0.00';
          if (ci >= 5) cell.numFmt = '#,##0';
        });
      });

      const totalRowNum = dataStart + rows.length;
      if (rows.length > 0) {
        const endRow = totalRowNum - 1;
        const totalRow = sheet.getRow(totalRowNum);
        totalRow.height = 26;
        sheet.mergeCells(`A${totalRowNum}:D${totalRowNum}`);

        for (let i = 1; i <= 8; i++) {
          const c = totalRow.getCell(i);
          c.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF1F5F9' },
          };
          c.font = {
            name: 'Arial',
            size: 9.5,
            bold: true,
            color: { argb: 'FF111318' },
          };
          c.border = {
            top: { style: 'medium', color: { argb: 'FF111318' } },
            bottom: { style: 'medium', color: { argb: 'FF111318' } },
            left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          };
        }

        totalRow.getCell(1).value = `TỔNG CỘNG (${rows.length} thí sinh)`;
        totalRow.getCell(1).alignment = {
          vertical: 'middle',
          horizontal: 'right',
        };

        const sumDefs: Array<[number, string, string]> = [
          [5, 'E', '#,##0.00'],
          [6, 'F', '#,##0'],
          [7, 'G', '#,##0'],
          [8, 'H', '#,##0'],
        ];
        for (const [colIdx, letter, fmt] of sumDefs) {
          const c = totalRow.getCell(colIdx);
          c.value = { formula: `SUM(${letter}${dataStart}:${letter}${endRow})` };
          c.numFmt = fmt;
          c.alignment = { vertical: 'middle', horizontal: 'right' };
        }
        return totalRowNum + 2;
      }

      return dataStart + 1;
    };

    const nextStart = renderAwardTable(
      3,
      `1. GIẢI THỜI LƯỢNG LIVE (${options.durationAwardVnd.toLocaleString('vi-VN')}đ) — Xếp hạng theo tổng giờ LIVE hợp lệ cao nhất`,
      'FFD9F7C6',
      'FF166534',
      [
        'Hạng',
        'Họ tên thí sinh',
        'Số điện thoại',
        'Mã NV',
        'Tổng giờ LIVE (giờ)',
        'Tổng phút LIVE',
        'Số phiên hợp lệ',
        'Tổng lượt xem',
      ],
      byDuration,
      4,
    );

    renderAwardTable(
      nextStart,
      '2. GIẢI SỐ LƯỢNG PHIÊN LIVE — Xếp hạng theo số phiên LIVE hợp lệ nhiều nhất',
      'FFD7D9FF',
      'FF1E1B4B',
      [
        'Hạng',
        'Họ tên thí sinh',
        'Số điện thoại',
        'Mã NV',
        'Tổng giờ LIVE (giờ)',
        'Tổng phút LIVE',
        'Số phiên hợp lệ',
        'Tổng lượt xem',
      ],
      bySessions,
      6,
    );
  }

  private computeScore(r: SubmissionDto): number {
    if (r.status !== SubmissionStatus.APPROVED) return 0;
    return r.viewsCount + r.interactionsCount * 5 + 500;
  }

  private safeText(value: string): string {
    const str = String(value ?? '');
    return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  }

  private getSafeHttpUrl(url: string): string | null {
    if (!url || !/^https?:\/\//i.test(url.trim())) return null;
    return url.trim();
  }

  private formatVnDateTime(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value ?? '';
    return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
  }
}
