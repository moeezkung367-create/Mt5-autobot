import { TrendingUp, TrendingDown } from 'lucide-react';
import { Trade } from '../lib/supabase';

interface Props {
  trades: Trade[];
  title: string;
}

export default function PositionsPanel({ trades, title }: Props) {
  function formatTime(timestamp: string) {
    const date = new Date(timestamp);
    return date.toLocaleString();
  }

  function formatPrice(price: number) {
    return price.toFixed(5);
  }

  return (
    <div className="bg-slate-800 rounded-lg p-6">
      <h2 className="text-xl font-bold text-white mb-4">{title}</h2>

      {trades.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-slate-400">No trades yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {trades.map((trade) => (
            <div
              key={trade.id}
              className="bg-slate-700 rounded-lg p-4 hover:bg-slate-650 transition"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {trade.type === 'BUY' ? (
                    <TrendingUp className="w-5 h-5 text-green-400" />
                  ) : (
                    <TrendingDown className="w-5 h-5 text-red-400" />
                  )}
                  <span className="font-semibold text-white">{trade.symbol}</span>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    trade.type === 'BUY'
                      ? 'bg-green-500/20 text-green-400'
                      : 'bg-red-500/20 text-red-400'
                  }`}>
                    {trade.type}
                  </span>
                </div>
                <div className={`text-sm font-semibold ${
                  trade.profit_loss > 0 ? 'text-green-400' :
                  trade.profit_loss < 0 ? 'text-red-400' :
                  'text-slate-400'
                }`}>
                  {trade.profit_loss > 0 ? '+' : ''}${trade.profit_loss.toFixed(2)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-slate-400">Entry:</span>
                  <span className="text-white ml-2">{formatPrice(trade.entry_price)}</span>
                </div>
                {trade.exit_price && (
                  <div>
                    <span className="text-slate-400">Exit:</span>
                    <span className="text-white ml-2">{formatPrice(trade.exit_price)}</span>
                  </div>
                )}
                <div>
                  <span className="text-slate-400">Lot:</span>
                  <span className="text-white ml-2">{trade.lot_size}</span>
                </div>
                <div>
                  <span className="text-slate-400">Status:</span>
                  <span className={`ml-2 ${
                    trade.status === 'OPEN' ? 'text-blue-400' :
                    trade.status === 'CLOSED' ? 'text-slate-400' :
                    'text-yellow-400'
                  }`}>
                    {trade.status}
                  </span>
                </div>
              </div>

              {trade.stop_loss && trade.take_profit && (
                <div className="grid grid-cols-2 gap-2 text-sm mt-2 pt-2 border-t border-slate-600">
                  <div>
                    <span className="text-slate-400">SL:</span>
                    <span className="text-red-400 ml-2">{formatPrice(trade.stop_loss)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">TP:</span>
                    <span className="text-green-400 ml-2">{formatPrice(trade.take_profit)}</span>
                  </div>
                </div>
              )}

              <div className="text-xs text-slate-500 mt-2">
                {formatTime(trade.open_time)}
                {trade.close_time && ` → ${formatTime(trade.close_time)}`}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
