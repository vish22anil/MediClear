import React, { useState } from 'react';
import { Outlet, Link } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Menu, Heart } from 'lucide-react';

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <div className="flex-1 flex flex-col md:pl-64 min-h-screen">
        <header className="md:hidden sticky top-0 z-50 flex items-center justify-between px-4 h-16 bg-card/80 backdrop-blur-xl border-b border-border">
          <Link to="/" className="flex items-center gap-2">
            <Heart className="w-6 h-6 text-primary" />
            <span className="font-bold text-lg">MediClear</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {/* Simple dummy button for mobile menu to show we can expand this */}
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-muted-foreground hover:bg-muted rounded-md shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="md:hidden bg-card border-b border-border p-4 space-y-2">
             <Link to="/" className="block py-2 text-sm font-medium">Home</Link>
             <Link to="/history" className="block py-2 text-sm font-medium">History</Link>
          </div>
        )}

        <div className="hidden md:flex justify-end items-center gap-4 p-4 border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-30 h-16">
          <ThemeToggle />
        </div>

        <main className="flex-1 p-4 md:p-8 overflow-y-auto w-full max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}