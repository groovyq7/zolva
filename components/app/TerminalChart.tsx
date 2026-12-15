"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CandlestickData, IChartApi, IPriceLine, ISeriesApi, ISeriesMarkersPluginApi, MouseEventParams, SeriesMarker, Time, UTCTimestamp } from "lightweight-charts";

import { candlesUrl, formatPrice, markersFor, ownMarkersFor, sideWord, timeframeOf, toBars, withLivePrice, type Bar, type ChartMarker, type OwnMarker, type Timeframe } from "@/lib/terminal/chart";
import type { OwnChart } from "@/components/app/TerminalTrade";
import type { TerminalMarket } from "@/lib/terminal/markets";
import type { TradeView } from "@/lib/terminal/panel";

type ChartLib = typeof import("lightweight-charts");

/** Reads the theme tokens from app/globals.css, so the chart follows light and dark mode. */
function themeColors() {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    text: read("--color-text-faint", "#8f8e8e"),
    grid: read("--color-border", "#f1f1f0"),
    border: read("--color-border-strong", "#e1e1e0"),
    gain: read("--color-gain", "#0a9a4c"),
    loss: read("--color-loss", "#e04400"),
    marker: read("--color-purple-rich", "#8075ff"),
    crosshair: read("--color-text-ghost", "#bcbbbb"),
  };
}

const toCandle = (bar: Bar): CandlestickData<UTCTimestamp> => ({ ...bar, time: bar.time as UTCTimestamp });

/** Hover card position, in pixels inside the chart, and the chart width it was measured against. */
type Hover = { x: number; y: number; width: number; marker: ChartMarker | null; own: OwnMarker | null } | null;

const timeLabel = (seconds: number) => `${new Date(seconds * 1000).toISOString().slice(5, 16).replace("T", " ")} UTC`;

/**
 * Candles from Lighter (in the browser; never through Zolva's Worker or database) with the published agents' trades
 * as markers. Hovering a marker's bar shows each agent's own reason. The visitor's own position is a price line at
 * its entry and their own fills are arrows marked "You", shown whatever the agent toggle says. TradingView Lightweight Charts, Apache 2.0:
 * its attribution logo stays on.
 */
export function TerminalChart({
  market,
  timeframe,
  live,
  trades,
  showTrades,
  own,
}: {
  market: TerminalMarket;
  timeframe: Timeframe;
  /** Newest Lighter price and when it was read (unix seconds). */
  live: { price: number; at: number } | null;
  trades: TradeView[];
  showTrades: boolean;
  own: OwnChart;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<{ lib: ChartLib; chart: IChartApi; series: ISeriesApi<"Candlestick">; markers: ISeriesMarkersPluginApi<Time> } | null>(null);
  // Bars tagged with the market and timeframe they were loaded for, so a switch never shows (or fits) the old ones.
  const key = `${market.symbol}|${timeframe}`;
  const [loaded, setLoaded] = useState<{ key: string; bars: Bar[] } | null>(null);
  const bars = loaded?.key === key ? loaded.bars : null;
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const error = failed?.key === key ? failed.message : null;
  const [hover, setHover] = useState<Hover>(null);
  // The chart is created after the library loads: effects that feed it wait for this.
  const [ready, setReady] = useState(false);
  const barSeconds = timeframeOf(timeframe).seconds;
  // Which market and timeframe the visible range was last fitted for.
  const fittedFor = useRef<string>("");

  // Create the chart once; the library is loaded only in the browser.
  useEffect(() => {
    let disposed = false;
    let observer: MutationObserver | null = null;
    void import("lightweight-charts").then((lib) => {
      const container = containerRef.current;
      if (disposed || !container) return;
      const colors = themeColors();
      const chart = lib.createChart(container, {
        autoSize: true,
        layout: { background: { type: lib.ColorType.Solid, color: "transparent" }, textColor: colors.text, fontFamily: "Inter, system-ui, sans-serif", fontSize: 11, attributionLogo: true },
        grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
        rightPriceScale: { borderColor: colors.border },
        timeScale: { borderColor: colors.border, timeVisible: true, secondsVisible: false, rightOffset: 4 },
        crosshair: { mode: lib.CrosshairMode.Normal, vertLine: { color: colors.crosshair }, horzLine: { color: colors.crosshair } },
      });
      const series = chart.addSeries(lib.CandlestickSeries, {
        upColor: colors.gain,
        downColor: colors.loss,
        borderVisible: false,
        wickUpColor: colors.gain,
        wickDownColor: colors.loss,
        priceFormat: { type: "price", precision: market.priceDecimals, minMove: 1 / 10 ** market.priceDecimals },
      });
      const markers = lib.createSeriesMarkers(series, []);
      chartRef.current = { lib, chart, series, markers };
      // Follow the theme toggle (<html data-theme>).
      observer = new MutationObserver(() => {
        const next = themeColors();
        chart.applyOptions({ layout: { textColor: next.text }, grid: { vertLines: { color: next.grid }, horzLines: { color: next.grid } }, rightPriceScale: { borderColor: next.border }, timeScale: { borderColor: next.border } });
        series.applyOptions({ upColor: next.gain, downColor: next.loss, wickUpColor: next.gain, wickDownColor: next.loss });
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      setReady(true);
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      chartRef.current?.chart.remove();
      chartRef.current = null;
      fittedFor.current = "";
      setReady(false);
    };
  }, [market.priceDecimals]);

  // Candles for the market and timeframe, straight from Lighter's public API.
  useEffect(() => {
    const controller = new AbortController();
    fetch(candlesUrl(market.lighterMarketId, timeframe, Date.now()), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Lighter answered ${response.status}`);
        return response.json();
      })
      .then((body) => setLoaded({ key: `${market.symbol}|${timeframe}`, bars: toBars(body) }))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setFailed({ key: `${market.symbol}|${timeframe}`, message: cause instanceof Error ? cause.message : "Lighter did not answer" });
      });
    return () => controller.abort();
  }, [market.lighterMarketId, market.symbol, timeframe]);

  const shown = useMemo(() => (bars && live ? withLivePrice(bars, live.price, live.at, barSeconds) : bars), [bars, live, barSeconds]);
  const chartMarkers = useMemo(
    () => (shown && shown.length && showTrades ? markersFor(trades, barSeconds, shown[0].time, shown[shown.length - 1].time) : []),
    [shown, trades, showTrades, barSeconds],
  );
  const ownMarkers = useMemo(
    () => (shown && shown.length ? ownMarkersFor(own.fills, barSeconds, shown[0].time, shown[shown.length - 1].time) : []),
    [shown, own.fills, barSeconds],
  );

  // Data into the chart. A new market or timeframe fits the view; a live tick only updates the last bar.
  useEffect(() => {
    const handle = chartRef.current;
    if (!handle || !shown) return;
    if (fittedFor.current !== key) {
      handle.series.setData(shown.map(toCandle));
      // About 160 bars in view; older ones are a scroll away.
      handle.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, shown.length - 160), to: shown.length + 4 });
      fittedFor.current = key;
    } else if (shown.length) {
      handle.series.update(toCandle(shown[shown.length - 1]));
    }
  }, [ready, shown, key]);

  useEffect(() => {
    const handle = chartRef.current;
    if (!handle) return;
    const colors = themeColors();
    const list: SeriesMarker<Time>[] = chartMarkers.map((marker) => ({
      time: marker.time as UTCTimestamp,
      position: marker.position,
      shape: "circle",
      color: marker.side === "short" || marker.side === "sell" ? colors.loss : marker.side === "buy" ? colors.gain : colors.marker,
      text: marker.text,
      size: 1,
    }));
    for (const marker of ownMarkers) {
      list.push({
        time: marker.time as UTCTimestamp,
        position: marker.position,
        shape: marker.side === "buy" ? "arrowUp" : "arrowDown",
        color: colors.marker,
        text: "You",
        size: 1.4,
      });
    }
    list.sort((a, b) => Number(a.time) - Number(b.time));
    handle.markers.setMarkers(list);
  }, [ready, chartMarkers, ownMarkers, shown]);

  // The open position: a dashed line at its entry price, labelled with side and size.
  const ownPosition = own.position;
  useEffect(() => {
    const handle = chartRef.current;
    if (!handle || !ownPosition) return;
    const colors = themeColors();
    const long = ownPosition.size > 0;
    const line: IPriceLine = handle.series.createPriceLine({
      price: ownPosition.entry,
      color: long ? colors.gain : colors.loss,
      lineWidth: 1,
      lineStyle: handle.lib.LineStyle.Dashed,
      axisLabelVisible: true,
      title: `You ${long ? "long" : "short"} ${Math.abs(ownPosition.size)}`,
    });
    return () => {
      // The series is gone when the chart was removed first (market change).
      if (chartRef.current?.series === handle.series) handle.series.removePriceLine(line);
    };
  }, [ready, ownPosition?.entry, ownPosition?.size]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hover card: the markers on the bar under the crosshair.
  useEffect(() => {
    const handle = chartRef.current;
    if (!handle) return;
    const byTime = new Map<number, ChartMarker[]>();
    for (const marker of chartMarkers) byTime.set(marker.time, [...(byTime.get(marker.time) ?? []), marker]);
    const ownByTime = new Map<number, OwnMarker>();
    for (const marker of ownMarkers) ownByTime.set(marker.time, marker);
    const onMove = (param: MouseEventParams<Time>) => {
      const found = typeof param.time === "number" ? byTime.get(param.time) : undefined;
      const ownFound = typeof param.time === "number" ? (ownByTime.get(param.time) ?? null) : null;
      if ((!found && !ownFound) || !param.point) {
        setHover(null);
        return;
      }
      if (!found) {
        setHover({ x: param.point.x, y: param.point.y, width: containerRef.current?.clientWidth ?? 0, marker: null, own: ownFound });
        return;
      }
      // Above-bar markers (short, close) win when both sit on one bar and the pointer is in the upper half.
      const height = containerRef.current?.clientHeight ?? 0;
      const width = containerRef.current?.clientWidth ?? 0;
      const pick = found.find((marker) => (param.point!.y < height / 2 ? marker.position === "aboveBar" : marker.position === "belowBar")) ?? found[0];
      setHover({ x: param.point.x, y: param.point.y, width, marker: pick, own: ownFound });
    };
    handle.chart.subscribeCrosshairMove(onMove);
    return () => handle.chart.unsubscribeCrosshairMove(onMove);
  }, [ready, chartMarkers, ownMarkers]);

  return (
    <div className="term-chart">
      <div ref={containerRef} className="term-chart__canvas" role="img" aria-label={`${market.symbol} ${timeframe} candles from Lighter${showTrades ? ", with Zolva agent trades" : ""}`} />
      {!bars && !error && <p className="term-chart__state">Loading {timeframe} candles from Lighter…</p>}
      {error && <p className="term-chart__state">Could not load candles from Lighter ({error}). They come straight from Lighter&apos;s public API; try again in a moment.</p>}
      {hover && (
        <div className="term-tip" style={{ left: Math.min(hover.x + 14, Math.max(0, hover.width - 270)), top: Math.max(8, hover.y - 24) }}>
          {hover.own && (
            <p className="term-tip__own">
              <b>You</b> · {hover.own.side === "buy" ? "bought" : "sold"} {hover.own.size} at {formatPrice(hover.own.price, market.priceDecimals)}
              {hover.own.count > 1 ? ` (${hover.own.count} fills)` : ""}
              <br />
              <span className="term-tip__when">{timeLabel(hover.own.ts)}</span>
            </p>
          )}
          {hover.marker?.trades.slice(0, 4).map((trade) => (
            <p key={`${trade.agentId}-${trade.ts}`}>
              <b>{trade.agentName}</b> · {sideWord(trade.side)} at {formatPrice(trade.price, market.priceDecimals)}
              <br />
              <span className="term-tip__when">{timeLabel(trade.ts + 3600)}</span>
              {trade.reasoning && (
                <>
                  <br />
                  {trade.reasoning}
                </>
              )}
            </p>
          ))}
          {hover.marker && hover.marker.trades.length > 4 && <p>And {hover.marker.trades.length - 4} more on this bar.</p>}
        </div>
      )}
    </div>
  );
}
