<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Masuk ke NURA</title>
    @vite('resources/css/app.css')
</head>
<body class="grid min-h-screen place-items-center bg-nura-muted px-4 py-10 font-sans text-nura-foreground">
    <main class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <a href="{{ route('home') }}" class="text-lg font-extrabold text-nura-blue">NURA</a>
        <h1 class="mt-4 text-2xl font-extrabold">Masuk ke NURA</h1>

        @if(session('success'))
            <p class="mt-4 rounded-xl bg-teal-50 p-3 text-teal-800" role="status">{{ session('success') }}</p>
        @endif
        @if(session('error'))
            <p class="mt-4 rounded-xl bg-rose-50 p-3 text-rose-800" role="alert">{{ session('error') }}</p>
        @endif

        <form action="{{ route('login') }}" method="POST" class="mt-6 space-y-4">
            @csrf
            <div>
                <label for="login" class="font-semibold">Username atau email</label>
                <input id="login" name="login" value="{{ old('login') }}" autocomplete="username" required
                    class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5">
                @error('login')<p class="mt-1 text-sm text-rose-700" role="alert">{{ $message }}</p>@enderror
            </div>
            <div>
                <label for="password" class="font-semibold">Kata sandi</label>
                <input id="password" type="password" name="password" autocomplete="current-password" required
                    class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5">
                @error('password')<p class="mt-1 text-sm text-rose-700" role="alert">{{ $message }}</p>@enderror
            </div>
            <a href="{{ route('forgot.password') }}" class="block text-right text-sm font-semibold text-nura-blue underline">Lupa kata sandi?</a>
            <button type="submit" class="w-full rounded-xl bg-nura-blue px-4 py-3 font-bold text-white">Masuk</button>
        </form>
    </main>
</body>
</html>
