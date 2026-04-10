import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, ArrowRight, Github, Facebook, Apple, ChevronLeft, Heart, Sparkles, CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

export default function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const navigate = useNavigate();

  const handleAuth = (e) => {
    e.preventDefault();
    navigate('/');
  };

  const socialButtons = [
    { label: 'Google', icon: <GoogleIcon /> },
    { label: 'Apple', icon: <Apple className="w-5 h-5 text-foreground" /> },
    { label: 'Facebook', icon: <Facebook className="w-5 h-5 text-[#1877F2]" /> },
    { label: 'GitHub', icon: <Github className="w-5 h-5 text-foreground" /> },
  ];

  const features = [
    "AI-Powered Medical Insights",
    "Multilingual Support",
    "Secure & Private Data",
    "Expert Pharmacist Analysis"
  ];

  return (
    <div className="min-h-screen w-full flex bg-background overflow-hidden text-foreground">
      
      {/* Left Side: Visual/Illustration (Hidden on Mobile) */}
      <div className="hidden lg:flex w-1/2 relative bg-primary/5 items-center justify-center p-12 overflow-hidden border-r border-border/50">
        <div className="absolute inset-0 z-0">
          <motion.div 
            animate={{ scale: [1, 1.2, 1], rotate: [0, 90, 0], opacity: [0.1, 0.2, 0.1] }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="absolute -top-[10%] -left-[10%] w-[80%] h-[80%] rounded-full bg-primary/30 blur-[120px]"
          />
          <motion.div 
            animate={{ scale: [1, 1.3, 1], rotate: [0, -90, 0], opacity: [0.05, 0.15, 0.05] }}
            transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
            className="absolute -bottom-[10%] -right-[10%] w-[70%] h-[70%] rounded-full bg-blue-500/20 blur-[100px]"
          />
        </div>

        <div className="relative z-10 max-w-lg">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="space-y-8"
          >
            <div className="flex items-center gap-3 mb-12">
              <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
                <Heart className="w-7 h-7 text-primary-foreground fill-current" />
              </div>
              <span className="text-3xl font-bold tracking-tight">MediClear</span>
            </div>

            <div className="space-y-6">
              <h2 className="text-4xl font-extrabold leading-tight">
                Your Health Journey, <br />
                <span className="text-primary italic">Simplified with AI.</span>
              </h2>
              <p className="text-lg text-muted-foreground font-medium">
                Join thousands of users who trust MediClear for instant medical report analysis and localized healthcare insights.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-12">
              {features.map((feature, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.1 }}
                  className="flex items-center gap-2 text-sm font-semibold text-foreground/80"
                >
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                  {feature}
                </motion.div>
              ))}
            </div>

            <div className="pt-12 text-center">
               <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="relative inline-block"
               >
                 <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full scale-75" />
                 <img 
                    src="/src/assets/login-illustration.png" 
                    alt="MediClear AI Illustration" 
                    className="relative z-10 w-full max-w-sm mx-auto drop-shadow-2xl"
                    onError={(e) => {
                      e.target.src = 'https://illustrations.popsy.co/blue/medical-report.svg';
                    }}
                 />
               </motion.div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right Side: Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-background relative overflow-hidden">
        {/* Mobile Background Elements */}
        <div className="lg:hidden absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[10%] left-[10%] w-[60%] h-[60%] rounded-full bg-primary/10 blur-[100px]" />
          <div className="absolute bottom-[10%] right-[10%] w-[50%] h-[50%] rounded-full bg-blue-500/10 blur-[100px]" />
        </div>

        <div className="w-full max-w-[420px] relative z-10">
          {/* Back Home Button */}
          <Link to="/" className="inline-flex items-center text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-primary mb-12 transition-all group">
            <ChevronLeft className="w-4 h-4 mr-1 transition-transform group-hover:-translate-x-1" /> Back to Dashboard
          </Link>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <div className="space-y-2">
              <h1 className="text-3xl font-bold tracking-tight">
                {isSignUp ? 'Get Started' : 'Welcome Back'}
              </h1>
              <p className="text-muted-foreground font-medium">
                {isSignUp ? 'Create an account to start your health journey' : 'Sign in to access your medical history and AI results'}
              </p>
            </div>

            {/* Social Logins */}
            <div className="grid grid-cols-2 gap-3">
              {socialButtons.map((btn, i) => (
                <button 
                  key={i} 
                  onClick={handleAuth}
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-card hover:bg-muted border border-border/60 hover:border-primary/30 rounded-2xl font-semibold text-sm transition-all shadow-sm active:scale-95"
                >
                  {btn.icon}
                  <span className="hidden sm:inline">{btn.label}</span>
                </button>
              ))}
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/60" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-widest font-bold">
                <span className="bg-background px-4 text-muted-foreground">Or with email</span>
              </div>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              <AnimatePresence mode="popLayout">
                {isSignUp && (
                  <motion.div
                    key="name"
                    initial={{ opacity: 0, height: 0, x: -20 }}
                    animate={{ opacity: 1, height: 'auto', x: 0 }}
                    exit={{ opacity: 0, height: 0, x: -20 }}
                  >
                    <label className="text-xs font-bold uppercase tracking-wider text-foreground/70 mb-2 block ml-1">Full Name</label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        className="w-full bg-muted/40 border-2 border-transparent border-b-border/30 rounded-2xl py-3 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-primary/50 focus:bg-background transition-all"
                        placeholder="John Doe"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required={isSignUp}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-foreground/70 mb-2 block ml-1">Email Address</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    className="w-full bg-muted/40 border-2 border-transparent border-b-border/30 rounded-2xl py-3 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-primary/50 focus:bg-background transition-all"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-end mb-2 ml-1 mr-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-foreground/70 block">Password</label>
                  {!isSignUp && <a href="#" className="text-xs font-bold text-primary hover:underline underline-offset-4">Forgot?</a>}
                </div>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    className="w-full bg-muted/40 border-2 border-transparent border-b-border/30 rounded-2xl py-3 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-primary/50 focus:bg-background transition-all"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button 
                type="submit"
                className="w-full py-4 px-6 bg-primary text-primary-foreground font-bold rounded-2xl hover:shadow-xl hover:shadow-primary/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 mt-8 group"
              >
                 <span>{isSignUp ? 'Create Free Account' : 'Sign In Now'}</span>
                 <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </button>
            </form>

            <div className="text-center">
              <p className="text-sm font-medium text-muted-foreground">
                {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
                <button 
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="font-bold text-primary hover:underline underline-offset-4 focus:outline-none transition-all"
                >
                  {isSignUp ? 'Sign in' : 'Join MediClear Today'}
                </button>
              </p>
            </div>
          </motion.div>

          {/* Footer Info */}
          <div className="mt-16 pt-8 border-t border-border/40 text-center lg:text-left">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60 mb-2">Security Guaranteed</p>
            <div className="flex items-center justify-center lg:justify-start gap-3 opacity-60">
              <Sparkles className="w-4 h-4 text-primary" />
              <p className="text-xs font-medium text-muted-foreground">256-bit SSL Encryption & HIPAA Compliant AI</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
