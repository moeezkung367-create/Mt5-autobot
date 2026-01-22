import { Trade } from '../lib/supabase';
import { BarChart3 } from 'lucide-react';

interface Props {
  trades: Trade[];
}

export default function PerformanceChart({ trades }: Props) {
  const cumulativePnL = trades.reduce((acc, trade) => {
    const lastValue = acc.length > 0 ? acc[acc.length - 1].value : 0;
    return [...acc, {
      value: lastValue + (trade.profit_loss || 0),
      time: new Date(trade.close_time || trade.open_time).getTime()
    }];
  }, [] as { value: number; time: number }[]);

  const maxPnL = Math.max(...cumulativePnL.map(p => p.value), 0);
  const minPnL = Math.min(...cumulativePnL.map(p => p.value), 0);
  const range = maxPnL - minPnL || 100;

  const winningTrades = trades.filter(t => t.profit_loss > 0);
  const losingTrades = trades.filter(t => t.profit_loss < 0);
  const totalProfit = winningTrades.reduce((sum, t) => sum + t.profit_loss, 0);
  const totalLoss = Math.abs(losingTrades.reduce((sum, t) => sum + t.profit_loss, 0));
  const profitFactor = totalLoss > 0 ? totalProfit / totalLoss : 0;

  return (
    <div className="bg-slate-800 rounded-lg p-6">
      <div className="flex items-center gap-3 mb-6">
        <BarChart3 className="w-6 h-6 text-blue-400" />
        <h2 className="text-xl font-bold text-white">Performance Analytics</h2>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-slate-700 rounded-lg p-4">
          <div className="text-sm text-slate-400 mb-1">Total Trades</div>
          <div className="text-2xl font-bold text-white">{trades.length}</div>
        </div>
        <div className="bg-slate-700 rounded-lg p-4">
          <div className="text-sm text-slate-400 mb-1">Win Rate</div>
          <div className="text-2xl font-bold text-green-400">
            {trades.length > 0 ? ((winningTrades.length / trades.length) * 100).toFixed(1) : '0'}%
          </div>
        </div>
        <div className="bg-slate-700 rounded-lg p-4">
          <div className="text-sm text-slate-400 mb-1">Profit Factor</div>
          <div className="text-2xl font-bold text-blue-400">
            {profitFactor.toFixed(2)}
          </div>
        </div>
        <div className="bg-slate-700 rounded-lg p-4">
          <div className="text-sm text-slate-400 mb-1">Net P&L</div>
          <div className={`text-2xl font-bold ${
            (totalProfit - totalLoss) >= 0 ? 'text-green-400' : 'text-red-400'
          }`}>
            ${(totalProfit - totalLoss).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="h-64 bg-slate-900 rounded-lg p-4">
        {cumulativePnL.length > 0 ? (
          <svg className="w-full h-full">
            <defs>
              <linearGradient id="pnlGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0.3" />
              </linearGradient>
            </defs>

            <line
              x1="0"
              y1="50%"
              x2="100%"
              y2="50%"
              stroke="#475569"
              strokeWidth="1"
              strokeDasharray="4"
            />

            <polyline
              fill="none"
              stroke="#10b981"
              strokeWidth="2"
              points={cumulativePnL
                .map((point, i) => {
                  const x = (i / (cumulativePnL.length - 1)) * 100;
                  const y = 50 - ((point.value / range) * 80);
                  return `${x},${y}`;
                })
                .join(' ')}
              vectorEffect="non-scaling-stroke"
            />

            {cumulativePnL.map((point, i) => {
              const x = (i / (cumulativePnL.length - 1)) * 100;
              const y = 50 - ((point.value / range) * 80);
              return (
                <circle
                  key={i}
                  cx={`${x}%`}
                  cy={`${y}%`}
                  r="3"
                  fill={point.value >= 0 ? '#10b981' : '#ef4444'}
                />
              );
            })}
          </svg>
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-slate-500">No trading data available</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 mt-4">
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
          <div className="text-sm text-green-400 mb-1">Winning Trades</div>
          <div className="text-xl font-bold text-green-400">{winningTrades.length}</div>
          <div className="text-sm text-slate-400 mt-1">+${totalProfit.toFixed(2)}</div>
        </div>
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <div className="text-sm text-red-400 mb-1">Losing Trades</div>
          <div className="text-xl font-bold text-red-400">{losingTrades.length}</div>
          <div className="text-sm text-slate-400 mt-1">-${totalLoss.toFixed(2)}</div>
        </div>
      </div>
    </div>
  );
}
