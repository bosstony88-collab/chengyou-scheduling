/**
 * 打卡防弊 + 鐘點費結算邏輯單元測試
 * 放置位置：server/payroll.test.ts
 */
import { describe, it, expect } from "vitest";
import {
  pickApplicableRate,
  haversineMeters,
  isWithinClockWindow,
  detectClockAnomaly,
  type RateWindow,
} from "./payroll";

describe("pickApplicableRate", () => {
  const rates: RateWindow[] = [
    { courseId: null, ratePerSession: 3000, effectiveFrom: new Date("2026-01-01"), effectiveTo: null },
    { courseId: 5, ratePerSession: 4500, effectiveFrom: new Date("2026-01-01"), effectiveTo: null },
    { courseId: null, ratePerSession: 2000, effectiveFrom: new Date("2025-01-01"), effectiveTo: new Date("2025-12-31") },
  ];

  it("課程專屬費率優先於老師預設費率", () => {
    expect(pickApplicableRate(rates, 5, new Date("2026-06-01"))).toBe(4500);
  });

  it("沒有課程專屬費率時回退到預設費率", () => {
    expect(pickApplicableRate(rates, 999, new Date("2026-06-01"))).toBe(3000);
  });

  it("已過期的費率區間不適用", () => {
    // 2025 年的舊費率 2000 已在 2025-12-31 失效，2026 年應該用新的 3000
    expect(pickApplicableRate(rates, 999, new Date("2025-06-01"))).toBe(2000);
    expect(pickApplicableRate(rates, 999, new Date("2026-01-15"))).toBe(3000);
  });

  it("完全沒有生效中的費率時回傳 null", () => {
    expect(pickApplicableRate([], 1, new Date("2026-06-01"))).toBeNull();
  });
});

describe("haversineMeters", () => {
  it("同一點距離為 0", () => {
    expect(haversineMeters(24.9936, 121.301, 24.9936, 121.301)).toBeCloseTo(0, 1);
  });

  it("已知兩點距離換算正確（約略量級檢查）", () => {
    // 約 0.001 度緯度差 ≈ 111 公尺
    const dist = haversineMeters(25.0, 121.5, 25.001, 121.5);
    expect(dist).toBeGreaterThan(90);
    expect(dist).toBeLessThan(130);
  });
});

describe("isWithinClockWindow", () => {
  const classDate = new Date("2026-03-02"); // 週一

  it("排定時段內視為正常", () => {
    const clockAt = new Date("2026-03-02T09:10:00");
    expect(isWithinClockWindow("09:00", "10:30", clockAt, classDate)).toBe(true);
  });

  it("提早在容許緩衝內視為正常", () => {
    const clockAt = new Date("2026-03-02T08:50:00"); // 提早10分鐘，預設緩衝15分
    expect(isWithinClockWindow("09:00", "10:30", clockAt, classDate)).toBe(true);
  });

  it("超出緩衝範圍太多視為異常", () => {
    const clockAt = new Date("2026-03-02T07:00:00"); // 提早2小時
    expect(isWithinClockWindow("09:00", "10:30", clockAt, classDate)).toBe(false);
  });
});

describe("detectClockAnomaly", () => {
  const cleanBase = {
    evidence: { lat: 25.0, lng: 121.5, deviceId: "device-A" },
    classroom: { latitude: 25.0, longitude: 121.5 },
    knownDeviceIds: ["device-A"],
    withinWindow: true,
  };

  it("完全正常的打卡不標記異常", () => {
    expect(detectClockAnomaly(cleanBase)).toBeNull();
  });

  it("超出打卡時間窗口 → out_of_window（優先於其他檢查）", () => {
    expect(detectClockAnomaly({ ...cleanBase, withinWindow: false })).toBe("out_of_window");
  });

  it("超出地理圍籬範圍 → geofence_fail", () => {
    // 相差約 0.05 度緯度 ≈ 5.5 公里，遠超過 200 公尺門檻
    const farEvidence = { ...cleanBase.evidence, lat: 25.05 };
    expect(detectClockAnomaly({ ...cleanBase, evidence: farEvidence })).toBe("geofence_fail");
  });

  it("教室沒有登記座標時不做地理圍籬檢查", () => {
    const noGeoClassroom = { latitude: null, longitude: null };
    const farEvidence = { ...cleanBase.evidence, lat: 25.5 };
    expect(detectClockAnomaly({ ...cleanBase, classroom: noGeoClassroom, evidence: farEvidence })).toBeNull();
  });

  it("老師第一次打卡（無歷史裝置）不算新裝置", () => {
    expect(detectClockAnomaly({ ...cleanBase, knownDeviceIds: [] })).toBeNull();
  });

  it("有歷史裝置但這支從沒出現過 → new_device", () => {
    expect(detectClockAnomaly({ ...cleanBase, evidence: { ...cleanBase.evidence, deviceId: "device-B" } })).toBe("new_device");
  });

  it("沒有提供裝置ID時不判定為新裝置異常", () => {
    expect(detectClockAnomaly({ ...cleanBase, evidence: { ...cleanBase.evidence, deviceId: null } })).toBeNull();
  });
});
