
import React, { useEffect, useState } from 'react';
import { DataService } from '../../services/api';
import { UsageLog } from '../../types';

const BillingPage: React.FC = () => {
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    DataService.getUsageLogs().then(data => {
      setLogs(data);
      setLoading(false);
    });
  }, []);

  const totalCost = logs.reduce((sum, log) => sum + log.cost, 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-liquid-surface to-gray-900 border border-gray-800 p-6 rounded-2xl">
          <h3 className="text-gray-400 text-sm mb-1">Total Spend</h3>
          <p className="text-3xl font-bold text-white">${totalCost.toFixed(4)}</p>
        </div>
        <div className="bg-gradient-to-br from-liquid-surface to-gray-900 border border-gray-800 p-6 rounded-2xl">
          <h3 className="text-gray-400 text-sm mb-1">Total Requests</h3>
          <p className="text-3xl font-bold text-liquid-accent">{logs.length}</p>
        </div>
      </div>

      <div className="bg-liquid-surface border border-gray-800 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-800">
          <h2 className="text-lg font-bold text-white">SmartSQL Usage Logs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-400">
            <thead className="bg-gray-900 text-xs uppercase font-medium">
              <tr>
                <th className="px-6 py-4">Timestamp</th>
                <th className="px-6 py-4">Event</th>
                <th className="px-6 py-4">Session</th>
                <th className="px-6 py-4">Tokens</th>
                <th className="px-6 py-4 text-right">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {loading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center">Loading logs...</td></tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-800/50 transition-colors">
                    <td className="px-6 py-4 font-mono">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                        log.event_type === 'INFERENCE' ? 'bg-purple-900 text-purple-200' :
                        log.event_type === 'TTS' ? 'bg-blue-900 text-blue-200' :
                        'bg-green-900 text-green-200'
                      }`}>
                        {log.event_type}
                      </span>
                    </td>
                    <td className="px-6 py-4">{log.session_id}</td>
                    <td className="px-6 py-4">{log.tokens}</td>
                    <td className="px-6 py-4 text-right text-white font-mono">${log.cost.toFixed(5)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default BillingPage;
