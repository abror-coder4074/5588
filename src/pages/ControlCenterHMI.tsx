import React, { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip as RTooltip, CartesianGrid } from "recharts";
import { Zap, Search, ShieldCheck, Activity, CircuitBoard, Bell, ThermometerSun, Factory, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";

// ==== NOTE: чистый JS без TypeScript-аннотаций ====

// --- Demo data ---
const now = new Date();
const fmt = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const loadData = Array.from({ length: 24 }).map((_, i) => ({
    t: fmt(new Date(now.getFullYear(), now.getMonth(), now.getDate(), i, 0, 0)),
    P: 40 + Math.round(20 * Math.sin((i / 24) * Math.PI * 2) + (i > 18 || i < 7 ? 10 : 0)),
}));

const feeders = [
    { id: "F1", name: "Фидер РП-1", status: "on", load: 67, alarms: 0, volts: 10.3 },
    { id: "F2", name: "Фидер РП-2", status: "on", load: 54, alarms: 1, volts: 10.1 },
    { id: "F3", name: "Фидер РП-3", status: "off", load: 0, alarms: 0, volts: 0 },
    { id: "F4", name: "Фидер РП-4", status: "on", load: 78, alarms: 2, volts: 9.9 },
];

const alarms = [
    { id: 101, ts: "10:07", sev: "P1", text: "КЗ на секции F4_X2 — отключено", ack: false },
    { id: 102, ts: "10:11", sev: "P2", text: "Повышение температуры масла Т‑2 (HST=96°C)", ack: false },
    { id: 103, ts: "10:15", sev: "P3", text: "Потеря телеметрии ТП‑7 (RTU)", ack: true },
];

// Абоненты/точки (примерные данные для перенапряжений)
const subscribers = [
    { id: "A1001", name: "Завод №3 (ТП‑1)", feeder: "F1", node: "TP1", voltage: 11.2 },
    { id: "A1002", name: "ЖК Восток (ТП‑7)", feeder: "F2", node: "TP7", voltage: 10.6 },
    { id: "A1003", name: "Бизнес‑центр (ТП‑3)", feeder: "F1", node: "TP3", voltage: 10.8 },
    { id: "A1004", name: "ТП‑12 (котельная)", feeder: "F4", node: "TP12", voltage: 10.4 },
];

export default function ControlCenterHMI() {
    const [role, setRole] = useState("dispatcher"); // viewer | dispatcher | engineer
    const [query, setQuery] = useState("");
    const [cmd, setCmd] = useState(null); // { feeder, action }
    const [twoHands, setTwoHands] = useState({ a: false, b: false });

    const filtered = useMemo(
        () => feeders.filter((f) => f.name.toLowerCase().includes(query.toLowerCase()) || f.id.toLowerCase().includes(query.toLowerCase())),
        [query]
    );

    const overLimit = 10.5; // Порог перенапряжения (пример для 10 кВ)
    const sortedSubs = useMemo(() => [...subscribers].sort((a, b) => b.voltage - a.voltage), []);
    const maxSub = sortedSubs[0];

    const canExecute = role !== "viewer" && twoHands.a && twoHands.b && cmd && cmd.feeder && cmd.action;

    return (
        <div className="w-full min-h-screen bg-linear-to-br from-slate-900/80 via-slate-800/70 to-slate-900/90">
            {/* Header */}
            <header className="sticky top-0 z-20 border-b bg-linear-to-r from-slate-900 via-indigo-900/90 to-slate-900 backdrop-blur-md shadow-[0_2px_8px_rgba(0,0,0,0.3)] overflow-hidden">
                <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-2.5 md:py-3 flex flex-wrap items-center justify-between gap-3 overflow-hidden">

                    {/* 🔷 Logo */}
                    <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center gap-2 sm:gap-3 select-none"
                    >
                        <div className="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-linear-to-br from-cyan-500 to-blue-600 shadow-[0_0_15px_rgba(56,189,248,0.6)]">
                            <CircuitBoard className="w-4 h-4 sm:w-5 sm:h-5 text-white drop-shadow-sm" />
                            <span className="absolute -inset-1 blur-md bg-cyan-400/30 rounded-xl" />
                        </div>
                        <span className="font-semibold text-white text-base sm:text-lg tracking-tight drop-shadow-sm whitespace-nowrap">
                            Центр управления сетью
                        </span>
                    </motion.div>

                    {/* 🔸 Tabs + Тревоги tugmasi */}
                    <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end overflow-hidden">

                        {/* 🔹 Tabs */}
                        <Tabs value={role} onValueChange={(v) => setRole(v)} className="flex-1 sm:flex-none overflow-hidden">
                            <TabsList
                                className="flex justify-between sm:justify-center bg-slate-800/60 border border-slate-700 
          rounded-xl shadow-inner p-1 w-full sm:w-auto flex-nowrap overflow-hidden"
                            >
                                <TabsTrigger
                                    value="viewer"
                                    className="data-[state=active]:bg-linear-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-500 
            data-[state=active]:text-white rounded-lg px-2 sm:px-3 py-1 text-xs sm:text-sm text-slate-300 transition-all whitespace-nowrap"
                                >
                                    Просмотр
                                </TabsTrigger>
                                <TabsTrigger
                                    value="dispatcher"
                                    className="data-[state=active]:bg-linear-to-r data-[state=active]:from-green-400 data-[state=active]:to-emerald-500 
            data-[state=active]:text-white rounded-lg px-2 sm:px-3 py-1 text-xs sm:text-sm text-slate-300 transition-all whitespace-nowrap"
                                >
                                    Диспетчер
                                </TabsTrigger>
                                <TabsTrigger
                                    value="engineer"
                                    className="data-[state=active]:bg-linear-to-r data-[state=active]:from-violet-500 data-[state=active]:to-indigo-500 
            data-[state=active]:text-white rounded-lg px-2 sm:px-3 py-1 text-xs sm:text-sm text-slate-300 transition-all whitespace-nowrap"
                                >
                                    Инженер
                                </TabsTrigger>
                            </TabsList>
                        </Tabs>

                        {/* 🔔 Тревоги */}
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        variant="outline"
                                        className="gap-1.5 sm:gap-2 rounded-xl border-slate-700 bg-slate-800/60 text-slate-200 
              hover:bg-slate-700 hover:text-cyan-300 hover:border-cyan-400 transition-all shadow-md 
              px-2.5 sm:px-3 py-1.5 sm:py-2 shrink-0"
                                    >
                                        <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 animate-pulse" />
                                        <span className="hidden sm:inline text-xs sm:text-sm font-medium">Тревоги</span>
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-xs font-medium bg-slate-900 text-cyan-200 px-2 py-1 rounded-md shadow">
                                    Панель активных тревог
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                </div>
            </header>





            {/* KPI row */}
            <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-4 gap-6">
                {[
                    { label: "Надёжность ЦОУ", value: "99.98%", icon: ShieldCheck, glow: "from-emerald-400 via-green-500 to-lime-400", shadow: "shadow-[0_0_25px_rgba(16,185,129,0.5)]" },
                    { label: "Под нагрузкой", value: "73 MW", icon: Zap, glow: "from-amber-400 via-yellow-500 to-orange-400", shadow: "shadow-[0_0_25px_rgba(251,191,36,0.5)]" },
                    { label: "Потери (расчет)", value: "5.1%", icon: Activity, glow: "from-rose-400 via-pink-500 to-red-500", shadow: "shadow-[0_0_25px_rgba(244,63,94,0.5)]" },
                    { label: "Макс. напряжение", value: `${maxSub.voltage.toFixed(2)} кВ @ ${maxSub.name}`, icon: TrendingUp, glow: "from-sky-400 via-blue-500 to-indigo-500", shadow: "shadow-[0_0_25px_rgba(59,130,246,0.5)]" },
                ].map(({ label, value, icon: Icon, glow, shadow }) => (
                    <Card
                        key={label}
                        className={`relative overflow-hidden rounded-2xl border border-slate-800/80 bg-linear-to-br from-slate-900/80 via-slate-800/70 to-slate-900/90 
                  backdrop-blur-lg ${shadow} transition-all hover:scale-[1.03] hover:shadow-[0_0_35px_rgba(56,189,248,0.4)] duration-300 group`}
                    >
                        <div className={`absolute inset-0 opacity-30 group-hover:opacity-60 bg-linear-to-br ${glow} blur-2xl transition-all duration-500`} />
                        <div className="absolute inset-0 border border-slate-700/70 rounded-2xl group-hover:border-cyan-400/60 transition-all duration-300" />

                        <CardContent className="relative z-10 p-6 flex items-center gap-4 text-slate-100">
                            <div className={`relative flex items-center justify-center w-12 h-12 rounded-xl bg-linear-to-br ${glow} ${shadow}`}>
                                <Icon className="w-6 h-6 text-white drop-shadow-md animate-pulse" />
                                <span className="absolute inset-0 blur-md bg-white/10 rounded-xl opacity-40" />
                            </div>

                            <div className="flex flex-col">
                                <div className="text-[13px] uppercase tracking-wide text-slate-400 font-medium">{label}</div>
                                <div className="text-xl font-semibold tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                                    {value}
                                </div>
                            </div>
                        </CardContent>

                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: [0.1, 0.25, 0.1] }}
                            transition={{ duration: 6, repeat: Infinity }}
                            className={`absolute -inset-10  ${glow} blur-3xl opacity-10`}
                        />
                    </Card>
                ))}
            </div>


            {/* Main layout */}
            <div className="max-w-7xl mx-auto px-4 pb-8 grid grid-cols-1 xl:grid-cols-3 gap-4">
                <Card className="xl:col-span-2 relative overflow-hidden shadow-[0_0_50px_rgba(56,189,248,0.4)] border border-cyan-800/60 rounded-2xl bg-linear-to-br from-[#0a0f1f] via-[#111827] to-[#0a0f1f] transition-all duration-700 hover:shadow-[0_0_80px_rgba(56,189,248,0.8)] hover:scale-[1.03]">
                    <CardContent className="p-4 sm:p-5 md:p-6 relative overflow-hidden">
                        {/* Energiya to‘lqin effekti */}
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.1),transparent_70%)] animate-[pulse_5s_ease-in-out_infinite]" />
                        <div className="absolute top-0 left-0 w-full h-full bg-[linear-gradient(120deg,transparent,rgba(56,189,248,0.1),transparent)] animate-[shine_6s_linear_infinite]" />

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 relative z-10 text-center sm:text-left">
                            <div className="flex items-center justify-center sm:justify-start gap-2 text-cyan-400 mb-2 sm:mb-0">
                                <span className="font-semibold text-base sm:text-lg md:text-xl tracking-wide drop-shadow-[0_0_8px_#22d3ee]">
                                    ⚡ Энергетическая схема (живая)
                                </span>
                            </div>
                            <div className="text-xs sm:text-sm text-slate-400">ПС → РП → ТП</div>
                        </div>

                        {/* SVG diagram */}
                        <div className="w-full flex justify-center">
                            <svg
                                viewBox="0 0 800 300"
                                className="w-[95%] sm:w-[90%] md:w-full h-56 sm:h-64 md:h-72 relative z-10 scale-[0.8] sm:scale-[0.9] md:scale-100"
                            >
                                <defs>
                                    <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                                        <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
                                    </marker>

                                    <filter id="glow">
                                        <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#22d3ee" />
                                    </filter>

                                    <style>{`
                                        @keyframes flow {
                                          0% { stroke-dashoffset: 100; }
                                          100% { stroke-dashoffset: 0; }
                                        }
                                        @keyframes electricPulse {
                                          0%, 100% { stroke: #22d3ee; filter: drop-shadow(0 0 6px #22d3ee); }
                                          50% { stroke: #67e8f9; filter: drop-shadow(0 0 12px #67e8f9); }
                                        }
                                        @keyframes spark {
                                          0% { opacity: 0; transform: translateY(0) scale(0.5); }
                                          50% { opacity: 1; transform: translateY(-4px) scale(1.2); }
                                          100% { opacity: 0; transform: translateY(-8px) scale(0.5); }
                                        }
                                       @keyframes surge {
                                          0% { r: 8; opacity: 0.4; }
                                          50% { r: 16; opacity: 1; }
                                          100% { r: 8; opacity: 0.4; }
                                        }
                                        @keyframes shine {
                                          0% { transform: translateX(-100%); }
                                          100% { transform: translateX(100%); }
                                        }
                                        .electric-line {
                                          stroke-dasharray: 14;
                                          animation: flow 1.2s linear infinite, electricPulse 2.5s ease-in-out infinite;
                                          stroke-linecap: round;
                                        }
                                        .spark {
                                          animation: spark 2s infinite;
                                        }
                                      `}</style>
                                </defs>

                                <g stroke="currentColor" fill="none" strokeWidth="2" filter="url(#glow)">
                                    <rect x="30" y="30" width="120" height="60" rx="12" stroke="#22d3ee" />
                                    <text x="90" y="63" textAnchor="middle" fill="white" fontSize="10" className="sm:text-[11px] md:text-[12px]">ПС 110/35</text>

                                    <line x1="150" y1="60" x2="260" y2="60" className="electric-line" markerEnd="url(#arrow)" />
                                    <rect x="260" y="40" width="120" height="40" rx="8" stroke="#38bdf8" />
                                    <text x="320" y="63" textAnchor="middle" fill="white" fontSize="10" className="sm:text-[11px] md:text-[12px]">РП-1</text>

                                    <line x1="380" y1="60" x2="490" y2="60" className="electric-line" markerEnd="url(#arrow)" />
                                    <rect x="490" y="40" width="120" height="40" rx="8" stroke="#38bdf8" />
                                    <text x="550" y="63" textAnchor="middle" fill="white" fontSize="10" className="sm:text-[11px] md:text-[12px]">ТП-1..n</text>

                                    <line x1="320" y1="80" x2="320" y2="150" className="electric-line" />
                                    <rect x="260" y="150" width="120" height="40" rx="8" stroke="#38bdf8" />
                                    <text x="320" y="173" textAnchor="middle" fill="white" fontSize="10" className="sm:text-[11px] md:text-[12px]">РП-2</text>

                                    <line x1="320" y1="190" x2="550" y2="190" className="electric-line" markerEnd="url(#arrow)" />
                                    <rect x="550" y="170" width="120" height="40" rx="8" stroke="#38bdf8" />
                                    <text x="610" y="193" textAnchor="middle" fill="white" fontSize="10" className="sm:text-[11px] md:text-[12px]">ТП-7</text>
                                </g>

                                <circle cx="220" cy="60" r="3" fill="#22d3ee" className="spark" />
                                <circle cx="410" cy="60" r="3" fill="#22d3ee" className="spark" />
                                <circle cx="320" cy="120" r="3" fill="#22d3ee" className="spark" />
                                <circle cx="470" cy="190" r="3" fill="#22d3ee" className="spark" />

                                <g>
                                    <circle cx="610" cy="190" r="10" stroke="#f43f5e" strokeWidth="3" className="animate-[surge_1.5s_infinite]" />
                                    <text x="610" y="160" textAnchor="middle" fill="#f43f5e" fontSize="9" className="animate-pulse">
                                        ⚠ Перенапряжение
                                    </text>
                                </g>
                            </svg>
                        </div>

                        {/* Status bloklar */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 sm:mt-6 text-center relative z-10">
                            {[
                                { name: "ПС 110/35", status: "АКТИВНА", color: "text-green-400" },
                                { name: "РП-1", status: "НОРМА", color: "text-cyan-400" },
                                { name: "ТП-7", status: "ПЕРЕНАПРЯЖЕНИЕ", color: "text-red-400" },
                            ].map((s, i) => (
                                <div
                                    key={i}
                                    className="bg-slate-800/70 border border-slate-700 rounded-xl py-2 hover:bg-slate-700/50 transition-all duration-300"
                                >
                                    <div className="text-sm sm:text-base text-slate-300">{s.name}</div>
                                    <div className={`text-xs sm:text-sm font-semibold ${s.color}`}>{s.status}</div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>



                {/* Feeders & Commands */}
                <Card className="shadow-xl bg-linear-to-br from-[#0f172a] via-[#1e293b] to-[#334155] text-slate-100 border border-slate-600 rounded-2xl overflow-hidden">
                    <CardContent className="p-5 space-y-4">
                        {/* 🔍 Search */}
                        <div className="flex items-center gap-2 bg-slate-800/60 rounded-xl px-3 py-2 border border-slate-600">
                            <Search className="w-4 h-4 text-blue-400" />
                            <Input
                                placeholder="Поиск фидера…"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                className="bg-transparent border-none text-slate-200 placeholder:text-slate-500 focus:ring-0 focus:outline-none w-full"
                            />
                        </div>

                        {/* ⚡ Feeders list */}
                        <div className="space-y-3 overflow-visible">
                            {filtered.map((f) => (
                                <div
                                    key={f.id}
                                    className={`p-3 rounded-xl flex items-center justify-between border transition-all duration-500 backdrop-blur-sm
                                            ${f.status === "on"
                                            ? "bg-linear-to-r from-green-500/10 to-green-400/5 border-green-400/60 shadow-[0_0_15px_#22c55e80]"
                                            : "bg-linear-to-r from-red-500/10 to-red-400/5 border-red-400/60 shadow-[0_0_10px_#ef444480]"
                                        }
                                            hover:scale-[1.02] hover:shadow-[0_0_15px_rgba(59,130,246,0.3)]`}
                                >
                                    <div>
                                        <div className="font-semibold text-slate-100 flex items-center gap-1">
                                            <span className="text-blue-400">⚡</span> {f.id} · {f.name}
                                        </div>
                                        <div className="text-xs text-slate-400">
                                            U={f.volts} кВ · Загрузка{" "}
                                            <span
                                                className={`font-semibold ${f.load > 80 ? "text-red-400" : "text-green-400"
                                                    }`}
                                            >
                                                {f.load}%
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        {f.alarms > 0 && (
                                            <Badge
                                                variant="destructive"
                                                className="animate-pulse bg-red-600 text-white shadow-[0_0_10px_#ef4444]"
                                            >
                                                🚨 Тревог: {f.alarms}
                                            </Badge>
                                        )}
                                        <div
                                            className={`relative flex items-center ${f.status === "on"
                                                ? "after:content-[''] after:absolute after:inset-0 after:rounded-full after:animate-[ping_1.5s_infinite]"
                                                : ""
                                                }`}
                                        >
                                            <Switch
                                                checked={f.status === "on"}
                                                onCheckedChange={(checked) =>
                                                    setCmd({ feeder: f.id, action: checked ? "on" : "off" })
                                                }
                                                disabled={role === "viewer"}
                                                className={`transition-all ${f.status === "on"
                                                    ? "data-[state=checked]:bg-green-500"
                                                    : "data-[state=unchecked]:bg-red-500"
                                                    }`}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* ⚠️ Warning */}
                        <div className="text-xs text-center text-slate-400 animate-pulse pt-2">
                            ⚠️ Операции требуют подтверждения 2-х операторов (двуручный пуск)
                        </div>
                    </CardContent>

                    {/* 🌌 BG decoration (optional neon line) */}
                    <div className="absolute inset-0 pointer-events-none">
                        <div className="absolute top-0 left-0 w-full h-px bg-linear-to-r from-blue-500 via-cyan-400 to-transparent animate-[pulse_3s_infinite]" />
                        <div className="absolute bottom-0 right-0 w-full h-px bg-linear-to-l from-green-400 via-yellow-400 to-transparent animate-[pulse_4s_infinite]" />
                    </div>
                </Card>



                {/* Alarms & Thermal */}
                <Card className="xl:col-span-3 relative overflow-hidden rounded-2xl border border-cyan-800/40 bg-linear-to-br from-[#0b1222] via-[#111827] to-[#0b1222] shadow-[0_0_40px_rgba(56,189,248,0.3)] hover:shadow-[0_0_60px_rgba(56,189,248,0.6)] transition-all duration-700">
                    <CardContent className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-6 relative z-10">
                        {/* ⚡ Chap blok — Nagruzka */}
                        <div className="lg:col-span-2">
                            <div className="flex items-center gap-2 mb-3 text-cyan-400 drop-shadow-[0_0_6px_#22d3ee]">
                                <Factory className="w-4 h-4" />
                                <span className="font-semibold tracking-wide">Нагрузка (P), прогноз</span>
                            </div>

                            <div className="h-56 relative">
                                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.08),transparent_80%)] animate-pulse" />
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={loadData} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                                        <defs>
                                            <linearGradient id="loadGradient" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.5} />
                                                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                        <XAxis dataKey="t" hide />
                                        <YAxis width={40} stroke="#38bdf8" fontSize={10} />
                                        <RTooltip
                                            contentStyle={{
                                                background: "#0f172a",
                                                border: "1px solid rgba(56,189,248,0.4)",
                                                borderRadius: "8px",
                                                color: "#e2e8f0",
                                                fontSize: "12px",
                                            }}
                                            formatter={(v) => [`${v} MW`, "P"]}
                                            labelFormatter={(l) => `Время ${l}`}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="P"
                                            stroke="#22d3ee"
                                            strokeWidth={2}
                                            fillOpacity={0.5}
                                            fill="url(#loadGradient)"
                                            animationDuration={1200}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* 🌡️ O‘ng blok — Тепловое состояние */}
                        <div className="space-y-3 relative z-10">
                            <div className="flex items-center gap-2 text-cyan-400 drop-shadow-[0_0_6px_#22d3ee]">
                                <ThermometerSun className="w-4 h-4" />
                                <span className="font-semibold tracking-wide">Тепловое состояние Т-2</span>
                            </div>

                            <div className="text-sm text-slate-300">HST: 96°C · TOIL: 82°C</div>
                            <Label className="text-xs text-slate-400">Ресурс (FAA)</Label>

                            <div className="relative">
                                <Progress value={72} className="h-2 rounded-full overflow-hidden" />
                                <div className="absolute top-0 left-0 w-full h-full bg-linear-to-r from-transparent via-cyan-400/20 to-transparent animate-[shine_4s_linear_infinite]" />
                            </div>

                            <div className="text-xs text-slate-400 italic">Риск ↑ · Рекомендуется эскалация охлаждения</div>

                            <div className="border border-slate-700/60 rounded-xl p-3 bg-slate-800/50 backdrop-blur-sm hover:bg-slate-700/40 transition-all duration-500">
                                <div className="text-xs font-medium mb-1 text-cyan-300">Активные тревоги</div>
                                <div className="space-y-1 max-h-28 overflow-auto pr-1 custom-scrollbar">
                                    {alarms.map((a) => (
                                        <div key={a.id} className="text-xs flex items-center justify-between text-slate-300">
                                            <div className="flex items-center gap-2">
                                                <Badge
                                                    variant={
                                                        a.sev === "P1"
                                                            ? "destructive"
                                                            : a.sev === "P2"
                                                                ? "secondary"
                                                                : "outline"
                                                    }
                                                >
                                                    {a.sev}
                                                </Badge>
                                                <span>{a.ts} — {a.text}</span>
                                            </div>
                                            {!a?.ack && (
                                                <Button
                                                    size="default"
                                                    variant="outline"
                                                    className="text-[11px] border-cyan-600/60 hover:bg-cyan-700/20 transition-all"
                                                >
                                                    Квитировать
                                                </Button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </CardContent>

                    {/* 🔵 Backlight effekti */}
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12),transparent_80%)] pointer-events-none" />
                </Card>


                {/* Overvoltage monitor */}
                <Card className="xl:col-span-3 relative overflow-hidden rounded-2xl border border-cyan-800/40 bg-linear-to-br from-[#0b1222] via-[#111827] to-[#0b1222] shadow-[0_0_40px_rgba(56,189,248,0.3)] hover:shadow-[0_0_60px_rgba(56,189,248,0.6)] transition-all duration-700">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.08),transparent_60%)] pointer-events-none" />

                    <CardContent className="p-5 relative z-10">
                        <div className="flex items-center gap-2 mb-4 text-cyan-400 drop-shadow-[0_0_6px_#22d3ee]">
                            <TrendingUp className="w-5 h-5 animate-pulse" />
                            <span className="font-semibold text-lg tracking-wide">Мониторинг перенапряжений (источники и абоненты)</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Абоненты с максимальным напряжением */}
                            <div className="border border-cyan-700/40 bg-slate-900/50 backdrop-blur-md rounded-2xl p-4 shadow-inner hover:bg-slate-800/60 hover:shadow-[0_0_20px_rgba(56,189,248,0.3)] hover:border-cyan-500/50 transition-all duration-500">
                                <div className="text-xs text-cyan-300 mb-3 font-medium uppercase tracking-wide">Абоненты с максимальным напряжением</div>
                                <div className="space-y-2 max-h-64 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-cyan-500/40 scrollbar-track-transparent">
                                    {sortedSubs.map((s, idx) => (
                                        <div
                                            key={s.id}
                                            className="flex items-center justify-between p-3 rounded-xl border border-cyan-800/40 bg-slate-800/70 hover:bg-slate-700/50 transition-all duration-300 shadow-sm"
                                        >
                                            <div>
                                                <div className="text-sm font-semibold text-cyan-100">
                                                    {idx === 0 ? "TOP" : idx + 1}. {s.name}
                                                </div>
                                                <div className="text-xs text-slate-400">
                                                    Фидер: {s.feeder} · Узел: {s.node} · ID: {s.id}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {s.voltage > overLimit ? (
                                                    <Badge
                                                        variant="destructive"
                                                        className="bg-red-600/80 text-white shadow-[0_0_10px_rgba(239,68,68,0.6)] animate-[pulse_1.5s_ease-in-out_infinite]"
                                                    >
                                                        {s.voltage.toFixed(2)} кВ
                                                    </Badge>
                                                ) : (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-cyan-500/50 text-cyan-300"
                                                    >
                                                        {s.voltage.toFixed(2)} кВ
                                                    </Badge>
                                                )}
                                                {s.voltage > overLimit && (
                                                    <Badge
                                                        variant="secondary"
                                                        className="bg-cyan-900/60 border border-cyan-500/50 text-cyan-300"
                                                    >
                                                        {">"}{overLimit} кВ
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Источник и путь перенапряжения */}
                            <div className="border border-cyan-700/40 bg-slate-900/50 backdrop-blur-md rounded-2xl p-4 shadow-inner hover:bg-slate-800/60 hover:shadow-[0_0_20px_rgba(56,189,248,0.3)] hover:border-cyan-500/50 transition-all duration-500">
                                <div className="text-xs text-cyan-300 mb-2 font-medium uppercase tracking-wide">Источник и путь перенапряжения</div>
                                <div className="text-sm text-slate-300 leading-tight">
                                    Текущий максимум:{" "}
                                    <span className="font-semibold text-cyan-400">{maxSub.name}</span>{" "}
                                    ({maxSub.voltage.toFixed(2)} кВ)
                                </div>
                                <ol className="list-decimal ml-4 mt-2 text-sm space-y-1 text-slate-300">
                                    <li>ПС 110/35 — проверить уставки РПН и напряжение на шинах 35/10 кВ</li>
                                    <li>РП по фидеру <span className="font-semibold text-cyan-300">{maxSub.feeder}</span> — состояние КУ, схема</li>
                                    <li>ТП/абонент <span className="font-semibold text-cyan-300">{maxSub.node}</span> — локальная генерация/КУ, перекос фаз</li>
                                </ol>
                                <div className="mt-3 text-xs text-slate-400 leading-snug">
                                    При превышении порога: <b className="text-cyan-300">VVO</b> / изменение уставок РПН + рекомендации <b className="text-cyan-300">FLISR</b> для перераспределения напряжений.
                                </div>
                            </div>
                        </div>
                    </CardContent>

                    {/* 🔵 Energiya effekti */}
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12),transparent_80%)] pointer-events-none" />
                </Card>

            </div>

            {/* Command dialog (two‑hands confirm) */}
            <Dialog open={!!cmd} onOpenChange={(o) => { if (!o) { setCmd(null); setTwoHands({ a: false, b: false }); } }}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Подтверждение операции</DialogTitle>
                        <DialogDescription>
                            {cmd && (cmd.action === "on" ? "Включение" : "Отключение")} {cmd && cmd.feeder}. Выполнить?
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3">
                        <div className="text-sm">Роль: <Badge>{role}</Badge></div>
                        <div className="bg-slate-50 p-3 rounded-lg text-sm">
                            Межблокировки: RZA=0, Ground=0, Disconnector=OK, DC=OK, Доступ=RBAC ✓
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="flex items-center justify-between border p-2 rounded-lg">
                                <Label>Оператор А</Label>
                                <Switch checked={twoHands.a} onCheckedChange={(v) => setTwoHands((p) => ({ ...p, a: v }))} />
                            </div>
                            <div className="flex items-center justify-between border p-2 rounded-lg">
                                <Label>Оператор B</Label>
                                <Switch checked={twoHands.b} onCheckedChange={(v) => setTwoHands((p) => ({ ...p, b: v }))} />
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => { setCmd(null); setTwoHands({ a: false, b: false }); }}>Отмена</Button>
                        <Button disabled={!canExecute} onClick={() => { setCmd(null); setTwoHands({ a: false, b: false }); }}>
                            Выполнить команду
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
