import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function PremiumLineChart({ data }) {
  return (
    <div className="h-96 w-full bg-gradient-to-br from-white/70 to-white/40 backdrop-blur-xl rounded-2xl p-4 border border-white/30 shadow-sm">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
          {/* Background grid */}
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />

          {/* X Axis */}
          <XAxis dataKey="period" tick={{ fill: "#6B7280", fontSize: 12 }} />

          {/* Y Axis */}
          <YAxis tickFormatter={(val) => `${val.toLocaleString()}`} tick={{ fill: "#6B7280", fontSize: 12 }} />

          {/* Tooltip */}
          <Tooltip 
            formatter={(value) => `${value.toLocaleString()}`} 
            contentStyle={{ borderRadius: "12px", backgroundColor: "white", border: "1px solid #E5E7EB", boxShadow: "0 4px 20px rgba(0,0,0,0.1)" }}
          />

          {/* Legend */}
          <Legend verticalAlign="top" height={36} iconType="circle" />

          {/* Sales Line */}
          <Line type="monotone" dataKey="sales" stroke="#3B82F6" strokeWidth={3} dot={{ r: 5 }} activeDot={{ r: 8 }} name="Sales" />

          {/* Purchases Line */}
          <Line type="monotone" dataKey="purchases" stroke="#8B5CF6" strokeWidth={3} dot={{ r: 5 }} activeDot={{ r: 8 }} name="Purchases" />

          {/* Profit Line */}
          <Line type="monotone" dataKey="profit" stroke="#10B981" strokeWidth={3} dot={{ r: 5 }} activeDot={{ r: 8 }} name="Profit" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
