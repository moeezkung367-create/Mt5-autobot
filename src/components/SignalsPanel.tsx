import { Signal } from '../lib/supabase';
import { ArrowUp, ArrowDown, Minus } from 'lucide-react';

interface Props {
  signals: Signal[];
}

export default function SignalsPanel({ signals }: Props) {
  function formatTime(timestamp: string) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  }

  return (
    <div className="bg-slate-800 rounded-lg p-6">
      <h2 className="text-xl font-bold text-white mb-4">Trading Signals</h2>

      {signals.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-slate-400">No signals yet</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[500px] overflow-y-auto">
          {signals.map((signal) => (
            <div
              key={signal.id}
              className="bg-slate-700 rounded-lg p-4 hover:bg-slate-650 transition"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {signal.signal_type === 'BUY' ? (
                    <div className="p-1 bg-green-500/20 rounded">
                      <ArrowUp className="w-4 h-4 text-green-400" />
                    </div>
                  ) : signal.signal_type === 'SELL' ? (
                    <div className="p-1 bg-red-500/20 rounded">
                      <ArrowDown className="w-4 h-4 text-red-400" />
                    </div>
                  ) : (
                    <div className="p-1 bg-slate-500/20 rounded">
                      <Minus className="w-4 h-4 text-slate-400" />
                    </div>
                  )}
                  <span className="font-semibold text-white">{signal.symbol}</span>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    signal.signal_type === 'BUY' ? 'bg-green-500/20 text-green-400' :
                    signal.signal_type === 'SELL' ? 'bg-red-500/20 text-red-400' :
                    'bg-slate-500/20 text-slate-400'
                  }`}>
                    {signal.signal_type}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {formatTime(signal.created_at)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-slate-400">Price:</span>
                  <span className="text-white ml-2">{signal.price.toFixed(5)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Direction:</span>
                  <span className={`ml-2 ${
                    signal.supertrend_direction === 'UP' ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {signal.supertrend_direction}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">ST Value:</span>
                  <span className="text-white ml-2">{signal.supertrend_value.toFixed(5)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Confidence:</span>
                  <span className="text-white ml-2">{(signal.confidence * 100).toFixed(0)}%</span>
                </div>
              </div>

              <div className="mt-2">
                <span className={`px-2 py-1 rounded text-xs ${
                  signal.executed
                    ? 'bg-blue-500/20 text-blue-400'
                    : 'bg-yellow-500/20 text-yellow-400'
                }`}>
                  {signal.executed ? 'Executed' : 'Pending'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
