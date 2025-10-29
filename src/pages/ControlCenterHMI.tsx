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
import { Zap, Search, ShieldCheck, Activity, CircuitBoard, Map, Bell, ThermometerSun, Factory, TrendingUp } from "lucide-react";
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
        <div className="w-full min-h-screen bg-slate-50 text-slate-900">
            {/* Header */}
            <div className="sticky top-0 z-10 backdrop-blur bg-white/70 border-b">
                <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
                    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2">
                        <CircuitBoard className="w-6 h-6" />
                        <span className="font-bold">Центр управления сетью</span>
                    </motion.div>
                    <div className="ml-auto flex items-center gap-2">
                        <Tabs value={role} onValueChange={(v) => setRole(v)}>
                            <TabsList>
                                <TabsTrigger value="viewer">Просмотр</TabsTrigger>
                                <TabsTrigger value="dispatcher">Диспетчер</TabsTrigger>
                                <TabsTrigger value="engineer">Инженер</TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="outline" className="gap-2"><Bell className="w-4 h-4" />Тревоги</Button>
                                </TooltipTrigger>
                                <TooltipContent>Панель активных тревог</TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                </div>
            </div>

            {/* KPI row */}
            <div className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                    { label: "Надёжность ЦОУ", value: "99.98%", icon: ShieldCheck },
                    { label: "Под нагрузкой", value: "73 MW", icon: Zap },
                    { label: "Потери (расчет)", value: "5.1%", icon: Activity },
                    { label: "Макс. напряжение", value: `${maxSub.voltage.toFixed(2)} кВ @ ${maxSub.name}`, icon: TrendingUp },
                ].map(({ label, value, icon: Icon }) => (
                    <Card key={label} className="shadow-sm">
                        <CardContent className="p-4 flex items-center gap-3">
                            <Icon className="w-5 h-5" />
                            <div>
                                <div className="text-xs text-slate-500">{label}</div>
                                <div className="text-sm md:text-base font-semibold wrap-break-word">{value}</div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Main layout */}
            <div className="max-w-7xl mx-auto px-4 pb-8 grid grid-cols-1 xl:grid-cols-3 gap-4">
                {/* Topology with overvoltage marker */}
                <Card className="xl:col-span-2 shadow-sm">
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2"><Map className="w-4 h-4" /><span className="font-semibold">Схема/топология</span></div>
                            <div className="text-xs text-slate-500">ПС-110/35 → РП → ТП</div>
                        </div>
                        <div className="rounded-xl border bg-white p-3">
                            <svg viewBox="0 0 800 300" className="w-full h-72">
                                <defs>
                                    <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                                        <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
                                    </marker>
                                </defs>
                                <g stroke="currentColor" fill="none">
                                    {/* Substation */}
                                    <rect x="30" y="30" width="120" height="60" rx="12" strokeWidth="2" />
                                    <text x="90" y="63" textAnchor="middle" fill="currentColor" fontSize="12">ПС 110/35</text>

                                    {/* RP-1 to TP-1..n */}
                                    <line x1="150" y1="60" x2="260" y2="60" strokeWidth="2" markerEnd="url(#arrow)" />
                                    <rect x="260" y="40" width="120" height="40" rx="8" strokeWidth="2" />
                                    <text x="320" y="63" textAnchor="middle" fill="currentColor" fontSize="12">РП-1</text>

                                    <line x1="380" y1="60" x2="490" y2="60" strokeWidth="2" markerEnd="url(#arrow)" />
                                    <rect x="490" y="40" width="120" height="40" rx="8" strokeWidth="2" />
                                    <text x="550" y="63" textAnchor="middle" fill="currentColor" fontSize="12">ТП-1..n</text>

                                    {/* Branch to RP-2 -> TP-7 */}
                                    <line x1="320" y1="80" x2="320" y2="150" strokeWidth="2" />
                                    <rect x="260" y="150" width="120" height="40" rx="8" strokeWidth="2" />
                                    <text x="320" y="173" textAnchor="middle" fill="currentColor" fontSize="12">РП-2</text>

                                    <line x1="320" y1="190" x2="550" y2="190" strokeWidth="2" markerEnd="url(#arrow)" />
                                    <rect x="550" y="170" width="120" height="40" rx="8" strokeWidth="2" />
                                    <text x="610" y="193" textAnchor="middle" fill="currentColor" fontSize="12">ТП‑7</text>

                                    {/* Status badges (labels) */}
                                    <text x="260" y="40" fill="currentColor" fontSize="10">F1 ON</text>
                                    <text x="260" y="170" fill="currentColor" fontSize="10">F3 OFF</text>

                                    {/* Over-voltage pin */}
                                    {maxSub.node === "TP1" && (
                                        <g>
                                            <circle cx="550" cy="60" r="10" strokeWidth="3" />
                                            <text x="550" y="30" textAnchor="middle" fill="currentColor" fontSize="10">Перенапряжение</text>
                                        </g>
                                    )}
                                    {maxSub.node === "TP7" && (
                                        <g>
                                            <circle cx="610" cy="190" r="10" strokeWidth="3" />
                                            <text x="610" y="160" textAnchor="middle" fill="currentColor" fontSize="10">Перенапряжение</text>
                                        </g>
                                    )}
                                </g>
                            </svg>
                        </div>
                    </CardContent>
                </Card>

                {/* Feeders & Commands */}
                <Card className="shadow-sm">
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-center gap-2">
                            <Search className="w-4 h-4" />
                            <Input placeholder="Поиск фидера…" value={query} onChange={(e) => setQuery(e.target.value)} />
                        </div>
                        <div className="space-y-2 max-h-80 overflow-auto pr-1">
                            {filtered.map((f) => (
                                <div key={f.id} className="p-3 border rounded-xl flex items-center gap-3 justify-between bg-white">
                                    <div>
                                        <div className="font-medium">{f.id} · {f.name}</div>
                                        <div className="text-xs text-slate-500">U={f.volts} кВ · Загрузка {f.load}%</div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {f.alarms > 0 && <Badge variant="destructive">Тревог: {f.alarms}</Badge>}
                                        <Switch
                                            checked={f.status === "on"}
                                            onCheckedChange={(checked) => setCmd({ feeder: f.id, action: checked ? "on" : "off" })}
                                            disabled={role === "viewer"}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="text-xs text-slate-500">Операции требуют подтверждения 2‑х операторов (двуручный пуск).</div>
                    </CardContent>
                </Card>

                {/* Alarms & Thermal */}
                <Card className="xl:col-span-3 shadow-sm">
                    <CardContent className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="lg:col-span-2">
                            <div className="flex items-center gap-2 mb-2"><Factory className="w-4 h-4" /><span className="font-semibold">Нагрузка (P), прогноз</span></div>
                            <div className="h-56">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={loadData} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="t" hide />
                                        <YAxis width={40} />
                                        <RTooltip formatter={(v) => [`${v} MW`, "P"]} labelFormatter={(l) => `Время ${l}`} />
                                        <Area type="monotone" dataKey="P" fillOpacity={0.25} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center gap-2"><ThermometerSun className="w-4 h-4" /><span className="font-semibold">Тепловое состояние Т‑2</span></div>
                            <div className="text-sm text-slate-600">HST: 96°C · TOIL: 82°C</div>
                            <Label className="text-xs">Ресурс (FAA)</Label>
                            <Progress value={72} />
                            <div className="text-xs text-slate-500">Риск ↑ · Рекомендуется эскалация охлаждения</div>
                            <div className="border rounded-xl p-2">
                                <div className="text-xs font-medium mb-1">Активные тревоги</div>
                                <div className="space-y-1 max-h-28 overflow-auto">
                                    {alarms.map((a) => (
                                        <div key={a.id} className="text-xs flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Badge variant={a.sev === "P1" ? "destructive" : a.sev === "P2" ? "secondary" : "outline"}>{a.sev}</Badge>
                                                <span>{a.ts} — {a.text}</span>
                                            </div>
                                            {!a?.ack && <Button size="default" variant="outline">Квитировать</Button>}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Overvoltage monitor */}
                <Card className="xl:col-span-3 shadow-sm">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-3"><TrendingUp className="w-4 h-4" /><span className="font-semibold">Мониторинг перенапряжений (источники и абоненты)</span></div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="border rounded-xl p-3">
                                <div className="text-xs text-slate-500 mb-2">Абоненты с максимальным напряжением</div>
                                <div className="space-y-2 max-h-64 overflow-auto">
                                    {sortedSubs.map((s, idx) => (
                                        <div key={s.id} className="flex items-center justify-between p-2 rounded-lg border bg-white">
                                            <div>
                                                <div className="text-sm font-medium">{idx === 0 ? "TOP" : idx + 1}. {s.name}</div>
                                                <div className="text-xs text-slate-500">Фидер: {s.feeder} · Узел: {s.node} · ID: {s.id}</div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {s.voltage > overLimit ? (
                                                    <Badge variant="destructive">{s.voltage.toFixed(2)} кВ</Badge>
                                                ) : (
                                                    <Badge variant="outline">{s.voltage.toFixed(2)} кВ</Badge>
                                                )}
                                                {s.voltage > overLimit && <Badge variant="secondary">{">"}{overLimit} кВ</Badge>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="border rounded-xl p-3">
                                <div className="text-xs text-slate-500 mb-2">Источник и путь перенапряжения</div>
                                <div className="text-sm">Текущий максимум: <span className="font-semibold">{maxSub.name}</span> ({maxSub.voltage.toFixed(2)} кВ)</div>
                                <ol className="list-decimal ml-4 mt-2 text-sm space-y-1">
                                    <li>ПС 110/35 — проверить уставки РПН и напряжение на шинах 35/10 кВ</li>
                                    <li>РП по фидеру <span className="font-semibold">{maxSub.feeder}</span> — состояние КУ, схема</li>
                                    <li>ТП/абонент <span className="font-semibold">{maxSub.node}</span> — локальная генерация/КУ, перекос фаз</li>
                                </ol>
                                <div className="mt-3 text-xs text-slate-500">При превышении порога: VVO/изменение уставок РПН + рекомендации FLISR для перераспределения напряжений.</div>
                            </div>
                        </div>
                    </CardContent>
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
