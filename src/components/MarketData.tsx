import { useState, useEffect } from 'react';
import { Activity, TrendingUp, TrendingDown } from 'lucide-react';
import { TradingConfig } from '../lib/supabase';

interface Props {
  config: TradingConfig | null;
}

export default function MarketData({ config }: Props) {
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [priceHistory, setPriceHistory] = useState<number[]>([]);
  const [priceChange, setPriceChange] = useState(0);

  useEffect(() => {
    if (config?.is_active) {
      fetchPrice();
      const interval = setInterval(fetchPrice, 2000);
      return () => clearInterval(interval);
    }
  }, [config]);

  async function fetchPrice() {
    if (!config) return;

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const response = await fetch(
        `${supabaseUrl}/functions/v1/mt5-bridge?action=tick&symbol=${config.symbol}`,
        {
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
        }
      );

      const data = await response.json();
      if (data.bid) {
        const newPrice = data.bid;
        setCurrentPrice(newPrice);

        setPriceHistory((prev) => {
          const updated = [...prev, newPrice];
          if (updated.length > 50) updated.shift();

          if (updated.length >= 2) {
            const change = ((newPrice - updated[updated.length - 2]) / updated[updated.length - 2]) * 100;
            setPriceChange(change);
          }

          return updated;
        });
      }
    } catch (error) {
      console.error('Failed to fetch price:', error);
    }
  }

  if (!config) {
    return (
      <div className="bg-slate-800 rounded-lg p-6 h-full">
        <div className="flex items-center justify-center h-full">
          <p className="text-slate-400">Configure your bot to see market data</p>
        </div>
      </div>
    );
  }

  const maxPrice = Math.max(...priceHistory);
  const minPrice = Math.min(...priceHistory);
  const priceRange = maxPrice - minPrice || 0.0001;

  return (
    <div className="bg-slate-800 rounded-lg p-6 h-full">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Activity className="w-6 h-6 text-blue-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">{config.symbol}</h2>
            <p className="text-sm text-slate-400">{config.timeframe} Timeframe</p>
          </div>
        </div>
        {currentPrice && (
          <div className="text-right">
            <div className="text-3xl font-bold text-white">
              {currentPrice.toFixed(5)}
            </div>
            <div className={`flex items-center gap-1 text-sm font-medium ${
              priceChange >= 0 ? 'text-green-400' : 'text-red-400'
            }`}>
              {priceChange >= 0 ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
              {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(3)}%
            </div>
          </div>
        )}
      </div>

      <div className="h-48 bg-slate-900 rounded-lg p-4 relative">
        {priceHistory.length > 1 ? (
          <svg className="w-full h-full">
            <defs>
              <linearGradient id="priceGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polyline
              fill="url(#priceGradient)"
              stroke="#3b82f6"
              strokeWidth="2"
              points={priceHistory
                .map((price, i) => {
                  const x = (i / (priceHistory.length - 1)) * 100;
                  const y = ((maxPrice - price) / priceRange) * 100;
                  return `${x},${y}`;
                })
                .join(' ')}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-slate-500">Waiting for price data...</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-4 mt-4">
        <div className="bg-slate-700 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">High</div>
          <div className="text-lg font-bold text-green-400">
            {maxPrice > 0 ? maxPrice.toFixed(5) : '-'}
          </div>
        </div>
        <div className="bg-slate-700 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">Low</div>
          <div className="text-lg font-bold text-red-400">
            {minPrice < Infinity ? minPrice.toFixed(5) : '-'}
          </div>
        </div>
        <div className="bg-slate-700 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">Spread</div>
          <div className="text-lg font-bold text-white">
            {priceRange > 0 ? (priceRange * 10000).toFixed(1) : '0.0'}
          </div>
        </div>
        <div className="bg-slate-700 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">Ticks</div>
          <div className="text-lg font-bold text-white">
            {priceHistory.length}
          </div>
        </div>
      </div>
    </div>
  );
}
