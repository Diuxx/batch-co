import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
} from "chart.js";
import { fmt, kcal } from "./components.js";
import { calorieSeries } from "./trends.js";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

export function updateCalorieChartTheme(chart) {
  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue("--color-accent").trim();
  const text = styles.getPropertyValue("--color-text-secondary").trim();
  const success = styles.getPropertyValue("--color-data1").trim();
  const border = styles.getPropertyValue("--color-border").trim();
  chart.data.datasets[0].backgroundColor = (context) => {
    const point = context.raw;
    return point?.incomplete ? text : point?.y < 0 ? success : accent;
  };
  chart.options.scales.x.ticks.color = text;
  chart.options.scales.y.ticks.color = text;
  chart.options.scales.x.grid.color = border;
  chart.options.scales.y.grid.color = border;
  chart.update("none");
}

export function createCalorieChart(canvas, state, date, span, mode, openDay) {
  const points = calorieSeries(state, date, span, mode);
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  const chart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: points.map((point) => fmt(point.date)),
      datasets: [
        {
          label: "Apports",
          data: points.map((point) => ({
            x: fmt(point.date),
            y: point.amount,
            incomplete: !point.info.valid,
          })),
          minBarLength: 2,
          borderRadius: 6,
          maxBarThickness: 48,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        tooltip: {
          callbacks: {
            label: (context) =>
              kcal(context.parsed.y) +
              (context.raw.incomplete ? " · incomplet" : ""),
          },
        },
      },
      scales: {
        x: { offset: true, ticks: { maxTicksLimit: 7 }, grid: {} },
        y: { beginAtZero: true, ticks: { callback: kcal }, grid: {} },
      },
      onClick: (event, _elements, current) => {
        const index = Math.round(current.scales.x.getValueForPixel(event.x));
        if (points[index]) queueMicrotask(() => openDay(points[index].date));
      },
    },
  });
  updateCalorieChartTheme(chart);
  return chart;
}
