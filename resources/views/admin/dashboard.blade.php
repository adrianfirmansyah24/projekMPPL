@extends('layouts.app')

@section('title', 'Admin Dashboard')

@section('content')
<div class="max-w-4xl mx-auto p-6">
    <nav class="flex flex-wrap gap-4 mb-6" aria-label="Pemeriksaan NURA">
        <a class="btn btn-primary" href="{{ route('home', ['tab' => 'screening']) }}">Mulai skrining balita</a>
        <a class="btn btn-primary" href="{{ route('home', ['tab' => 'mental_scan']) }}">Buka kuesioner perilaku anak</a>
        <a class="btn btn-primary" href="{{ route('home', ['tab' => 'food_ai']) }}">Rekomendasi makanan</a>
        <a class="btn btn-primary" href="{{ route('home', ['tab' => 'faskes']) }}">Faskes terdekat</a>
        <a class="btn btn-primary" href="{{ route('home', ['tab' => 'history']) }}">Riwayat pemeriksaan</a>
    </nav>
    <div class="cyber-card p-8 mb-6" style="border-color: var(--red); position: relative;">
        <!-- Glow Effect -->
        <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: radial-gradient(circle at 10% 10%, rgba(239,68,68,0.1), transparent 50%); pointer-events: none; border-radius: 12px;"></div>
        
        <div class="flex items-center gap-6 mb-6">
            <div style="width: 80px; height: 80px; border-radius: 50%; background: linear-gradient(135deg, var(--red), var(--orange)); padding: 3px;">
                <img src="{{ auth()->user()->avatar ? asset('storage/' . auth()->user()->avatar) : 'https://www.gravatar.com/avatar/' . md5(auth()->user()->email) . '?d=mp' }}" 
                     style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; border: 3px solid var(--bg);" 
                     alt="Avatar">
            </div>
            <div>
                <span class="text-[10px] uppercase font-extrabold text-[var(--red)] tracking-widest font-mono">Terminal Root Access</span>
                <h1 class="text-2xl font-extrabold text-white mt-1">{{ auth()->user()->name }} (ADMIN)</h1>
                <p class="text-xs text-[var(--text2)] font-mono mt-0.5">{{ auth()->user()->email }}</p>
            </div>
        </div>

        <div style="border-top: 1px solid var(--border); padding-top: 24px;" class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
                <span class="text-[10px] uppercase font-bold text-[var(--text3)] tracking-wider block">Username</span>
                <span class="text-sm font-semibold text-white font-mono">{{ auth()->user()->username }}</span>
            </div>
            <div>
                <span class="text-[10px] uppercase font-bold text-[var(--text3)] tracking-wider block">Nomor Telepon</span>
                <span class="text-sm font-semibold text-white font-mono">{{ auth()->user()->phone }}</span>
            </div>
            <div>
                <span class="text-[10px] uppercase font-bold text-[var(--text3)] tracking-wider block">Role Privilege</span>
                <span class="text-xs font-bold font-mono px-2 py-0.5 rounded bg-red-950/50 text-[var(--red)] border border-red-500/20 inline-block mt-1">
                    {{ auth()->user()->role->display_name }}
                </span>
            </div>
            <div>
                <span class="text-[10px] uppercase font-bold text-[var(--text3)] tracking-wider block">System Access</span>
                <span class="text-xs font-bold font-mono px-2 py-0.5 rounded bg-emerald-950/50 text-[var(--green)] border border-emerald-500/20 inline-block mt-1">
                    <i class="fas fa-shield-alt"></i> Full Console Access
                </span>
            </div>
        </div>
    </div>
 
    <div class="cyber-card p-6 mt-6">
        <h2 class="text-xl font-bold mb-3">Data pemeriksaan anak</h2>
        <p class="mb-4">Buka lembar Google Sheets data pemeriksaan anak.</p>
        <a class="btn btn-primary" href="{{ route('home', ['tab' => 'admin_import']) }}">Buka spreadsheet data anak</a>
    </div>
</div>
@endsection
