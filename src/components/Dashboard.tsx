import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { TradingConfig, Trade, Signal } from '../lib/supabase';
import TradingControls from './TradingControls';
import PositionsPanel from './PositionsPanel';
import SignalsPanel from './SignalsPanel';
import PerformanceChart from './PerformanceChart';
import MarketData from './MarketData';

export default function Dashboard() {
  const [config, setConfig] = useState<TradingConfig | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    checkUser();
    setupRealtimeSubscriptions();
  }, []);

  async function checkUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setUser(user);
      loadConfig(user.id);
      loadTrades(user.id);
      loadSignals(user.id);
    }
    setIsLoading(false);
  }

  async function loadConfig(userId: string) {
    const { data } = await supabase
      .from('trading_config')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (data) {
      setConfig(data);
    }
  }

  async function loadTrades(userId: string) {
    const { data } = await supabase
      .from('trades')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (data) {
      setTrades(data);
    }
  }

  async function loadSignals(userId: string) {
    const { data } = await supabase
      .from('signals')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);

    if (data) {
      setSignals(data);
    }
  }

  function setupRealtimeSubscriptions() {
    const tradesChannel = supabase
      .channel('trades-changes')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'trades' },
        () => {
          if (user) loadTrades(user.id);
        }
      )
      .subscribe();

    const signalsChannel = supabase
      .channel('signals-changes')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'signals' },
        () => {
          if (user) loadSignals(user.id);
        }
      )
      .subscribe();

    return () => {
      tradesChannel.unsubscribe();
      signalsChannel.unsubscribe();
    };
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="bg-slate-800 p-8 rounded-lg shadow-xl max-w-md w-full">
          <h1 className="text-2xl font-bold text-white mb-6">MT5 AutoTrading AI</h1>
          <p className="text-slate-300 mb-4">Sign in to access your trading dashboard</p>
          <button
            onClick={async () => {
              const { error } = await supabase.auth.signInAnonymously();
              if (!error) checkUser();
            }}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition"
          >
            Get Started
          </button>
        </div>
      </div>
    );
  }

  const openTrades = trades.filter(t => t.status === 'OPEN');
  const closedTrades = trades.filter(t => t.status === 'CLOSED');
  const totalPnL = closedTrades.reduce((sum, t) => sum + (t.profit_loss || 0), 0);
  const winningTrades = closedTrades.filter(t => t.profit_loss > 0);
  const winRate = closedTrades.length > 0
    ? ((winningTrades.length / closedTrades.length) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="max-w-[1920px] mx-auto p-6">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">MT5 HFT AutoTrading</h1>
            <p className="text-slate-400">SuperTrend AI Strategy</p>
          </div>
          <div className="flex gap-4">
            <div className="bg-slate-800 px-6 py-3 rounded-lg">
              <div className="text-slate-400 text-sm">Total P&L</div>
              <div className={`text-2xl font-bold ${totalPnL >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                ${totalPnL.toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-800 px-6 py-3 rounded-lg">
              <div className="text-slate-400 text-sm">Win Rate</div>
              <div className="text-2xl font-bold text-white">{winRate}%</div>
            </div>
            <div className="bg-slate-800 px-6 py-3 rounded-lg">
              <div className="text-slate-400 text-sm">Open Positions</div>
              <div className="text-2xl font-bold text-white">{openTrades.length}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2">
            <MarketData config={config} />
          </div>
          <div>
            <TradingControls
              config={config}
              onConfigUpdate={(newConfig) => setConfig(newConfig)}
              userId={user.id}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <PositionsPanel trades={openTrades} title="Open Positions" />
          <SignalsPanel signals={signals} />
        </div>

        <div className="grid grid-cols-1 gap-6">
          <PerformanceChart trades={closedTrades} />
          <PositionsPanel trades={closedTrades.slice(0, 10)} title="Recent Closed Trades" />
        </div>
      </div>
    </div>
  );
}
