import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Mic, MicOff, Image as ImageIcon, Loader2, Edit3, Trash2, MapPin, Phone, Globe } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { askAura, readIn } from '../../api/mediclear';
import { useLanguage } from '../../contexts/LanguageContext';
import { LANGUAGES } from '../../firstAid/language';
import { shrinkImage } from '../../utils/prepareFile';

const EMERGENCY_NUMBERS = [
  { name: 'Emergency (all services)', phone: '112' },
  { name: 'Ambulance', phone: '108' },
];

const GREETING = {
  role: 'model',
  local: true,
  text: "Hi, I'm Aura. Are you or someone else experiencing a health issue? Tell me or show me a photo, and I'll give you immediate advice on what to do right now.",
};

export function AuraAssistant() {
  const { language } = useLanguage();
  // The language picked under an answer. The next answers use it too.
  const [chosen, setChosen] = useState(null);
  const [changing, setChanging] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('aura_chat_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return [GREETING];
  });

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [showHospitals, setShowHospitals] = useState(false);
  
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const chatRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    // Photos are left out. They are private and quickly fill the browser storage.
    const withoutPhotos = messages.map(({ image, ...message }) => ({
      ...message,
      text: message.text || (image ? '(photo)' : ''),
    }));
    try {
      localStorage.setItem('aura_chat_history', JSON.stringify(withoutPhotos));
    } catch {
      console.warn('Chat history could not be saved.');
    }
  }, [messages]);

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open-aura', handleOpen);
    return () => window.removeEventListener('open-aura', handleOpen);
  }, []);

  // Loads the saved guides early, so they are ready if the internet drops.
  useEffect(() => {
    if (isOpen) import('../../firstAid/savedAnswer.js').catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const speak = (text, code) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/[*#]/g, '');
      const utterance = new SpeechSynthesisUtterance(cleanText);
      // An English voice skips words in other scripts.
      if (code && code !== 'en' && code !== 'hinglish') utterance.lang = `${code}-IN`;
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      setSelectedImage(await shrinkImage(file, 1200));
    } catch (error) {
      alert(error.message);
    }
  };

  const removeSelectedImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const deleteMessagePair = (userIndex) => {
    setMessages(prev => {
      const newMessages = [...prev];
      newMessages.splice(userIndex, 2);
      return newMessages;
    });
  };

  const editMessage = (idx, text) => {
    setInputText(text);
    deleteMessagePair(idx);
  };

  const startAgain = () => {
    window.speechSynthesis?.cancel();
    setMessages([GREETING]);
  };

  const changeLanguage = async (message, code) => {
    window.speechSynthesis?.cancel();
    const update = (change) => setMessages(prev => prev.map((m) => (m === message ? { ...m, ...change } : m)));
    setChosen(code);
    const original = message.original ?? { text: message.text, topics: message.topics, language: message.language };
    if (code === original.language) {
      update({ ...original, original: undefined, problem: undefined });
      return;
    }
    setChanging(message);
    try {
      const { text, topics } = await readIn({ ...message, text: original.text }, code);
      update({ text, topics, language: code, original, problem: undefined });
      speak(text, code);
    } catch (error) {
      update({ problem: error.message });
    } finally {
      setChanging(null);
    }
  };

  const handleSend = async (topic) => {
    const picked = topic?.id ? topic : null;
    const textToSend = picked ? picked.title : inputText;
    const imageToSend = picked ? null : selectedImage;
    if (isLoading || (!textToSend.trim() && !imageToSend)) return;
    const userMessage = { role: 'user', text: textToSend, image: imageToSend, topic: picked?.id };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setShowHospitals(false);
    setIsLoading(true);

    try {
      const history = messages.filter((msg) => !msg.local).map((msg) => ({ role: msg.role, text: msg.text, topic: msg.topic }));
      const answer = await askAura([...history, userMessage], { site: language, chosen });
      setMessages(prev => [...prev, { role: 'model', ...answer }]);
      speak(answer.text, answer.language);
    } catch (error) {
      console.error('Aura Chat Error:', error);
      setMessages(prev => [...prev, { role: 'model', local: true, text: 'I could not load an answer. If this is serious, call **112** or **108** now. Otherwise, check your internet and send it again.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Your browser doesn't support speech recognition.");
    
    if (isRecording) {
      if (recognitionRef.current) recognitionRef.current.stop();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsRecording(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (transcript) {
        setInputText(prev => {
          const newText = prev ? prev + ' ' + transcript : transcript;
          setTimeout(() => {
            const btn = document.getElementById('aura-send-btn');
            if (btn && !btn.disabled) btn.click();
          }, 400);
          return newText;
        });
      }
    };
    recognition.onerror = (event) => setIsRecording(false);
    recognition.onend = () => setIsRecording(false);
    
    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 p-4 bg-primary text-primary-foreground rounded-full shadow-xl hover:bg-primary/90 hover:scale-105 transition-all z-50 ${isOpen ? 'hidden' : 'flex'} items-center justify-center`}
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      {/* Slide-out Panel */}
      <div className={`fixed top-0 right-0 h-full w-full sm:w-[500px] bg-card border-l border-border shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : 'translate-x-full'} flex flex-col`}>
        
        <div className="flex items-center justify-between p-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <MessageCircle className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Aura Assistant</h3>
              <p className="text-xs text-muted-foreground">Immediate First-Aid & Care</p>
            </div>
          </div>
          {messages.length > 1 && (
            <button onClick={startAgain} disabled={isLoading} className="ml-auto mr-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted rounded-full disabled:opacity-50">
              New problem
            </button>
          )}
          <button aria-label="Close Aura" onClick={() => { setIsOpen(false); window.speechSynthesis.cancel(); }} className="p-2 text-muted-foreground hover:bg-muted rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} group`}>
              
              {/* User Message Actions */}
              {msg.role === 'user' && (
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-center gap-1 mr-2">
                  <button onClick={() => editMessage(idx, msg.text)} className="p-1.5 focus:outline-none bg-muted hover:bg-muted-foreground/20 text-muted-foreground rounded-full shadow-sm" title="Edit Message">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteMessagePair(idx)} className="p-1.5 focus:outline-none bg-destructive/10 hover:bg-destructive/20 text-destructive rounded-full shadow-sm" title="Delete Message">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className={`relative max-w-[85%] rounded-2xl px-4 py-3 ${msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-muted text-foreground rounded-bl-none'}`}>
                {msg.image && (
                  <img src={msg.image} alt="User Upload" className="max-w-full rounded-lg mb-2 border border-primary/20 max-h-48 object-cover" />
                )}
                <ReactMarkdown className="text-sm leading-relaxed space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5">
                  {msg.text}
                </ReactMarkdown>
                {msg.topics?.length > 0 && (
                  <div className="mt-3 flex flex-col items-start gap-2">
                    {msg.topics.map((topic) => (
                      <button key={topic.id} onClick={() => handleSend(topic)} disabled={isLoading || idx !== messages.length - 1} className="text-left text-sm px-3 py-2 rounded-lg border border-primary/40 bg-card hover:bg-primary/10 disabled:opacity-50">
                        {topic.title}
                      </button>
                    ))}
                  </div>
                )}
                {msg.source && (
                  <a href={msg.source} target="_blank" rel="noopener noreferrer" className="mt-3 block text-xs text-primary underline">
                    Read more: {new URL(msg.source).hostname.replace('www.', '')}
                  </a>
                )}
                {msg.role === 'model' && !msg.local && (
                  <label className="mt-3 pt-3 border-t border-border flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Globe className="w-4 h-4 text-primary" />
                    Read in
                    <select
                      value={msg.language ?? ''}
                      onChange={(e) => changeLanguage(msg, e.target.value)}
                      disabled={isLoading || Boolean(changing)}
                      className="bg-card text-foreground text-sm border border-border rounded-lg px-2 py-1.5 disabled:opacity-50"
                    >
                      {!msg.language && <option value="" disabled>Choose a language</option>}
                      {[msg.language, msg.original?.language].includes('hinglish') && <option value="hinglish">Hinglish</option>}
                      {LANGUAGES.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
                    </select>
                    {changing === msg && <Loader2 className="w-4 h-4 animate-spin" />}
                    {msg.problem && <span role="alert" className="w-full text-destructive">{msg.problem}</span>}
                  </label>
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-muted text-muted-foreground max-w-[80%] rounded-2xl px-4 py-3 rounded-bl-none flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Aura is thinking...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-border bg-card relative">
          
          {/* Hospital Locator Popover */}
          {showHospitals && (
            <div className="absolute bottom-full left-4 right-4 mb-2 bg-popover text-popover-foreground rounded-xl shadow-xl border border-border p-3 max-h-64 overflow-y-auto">
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-semibold text-sm flex items-center gap-2"><Phone className="w-4 h-4 text-primary" /> Get help now (India)</h4>
                <button onClick={() => setShowHospitals(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
              </div>
              <div className="space-y-3">
                {EMERGENCY_NUMBERS.map(({ name, phone }) => (
                  <a key={phone} href={`tel:${phone}`} className="flex justify-between items-center p-3 bg-muted/40 hover:bg-muted rounded-lg text-sm">
                    <span className="font-medium text-foreground">{name}</span>
                    <span className="font-semibold text-primary">Call {phone}</span>
                  </a>
                ))}
                <a href="https://www.google.com/maps/search/?api=1&query=hospital+near+me" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-3 bg-muted/40 hover:bg-muted rounded-lg text-sm font-medium text-foreground">
                  <MapPin className="w-4 h-4 text-primary" /> Find hospitals near me on Google Maps
                </a>
              </div>
            </div>
          )}

          {selectedImage && (
            <div className="mb-3 relative inline-block">
              <img src={selectedImage} alt="Preview" className="h-16 w-16 object-cover rounded-lg border border-border" />
              <button onClick={removeSelectedImage} className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-0.5">
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 relative">
            <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
            
            <button
              onClick={() => setShowHospitals(!showHospitals)}
              className={`p-2 shrink-0 rounded-full ${showHospitals ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:bg-muted'}`}
              title="Emergency numbers and hospitals"
            >
              <MapPin className="w-5 h-5" />
            </button>

            <button onClick={() => fileInputRef.current?.click()} className="p-2 text-muted-foreground hover:bg-muted rounded-full shrink-0" title="Add a photo">
              <ImageIcon className="w-5 h-5" />
            </button>
            
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
              }}
              placeholder="Ask for immediate advice..."
              className="flex-1 bg-muted rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary min-h-[44px] max-h-32 resize-none"
              rows={1}
            />
            
            <button onClick={toggleRecording} className={`p-2 shrink-0 rounded-full ${isRecording ? 'bg-destructive/20 text-destructive' : 'text-muted-foreground hover:bg-muted'}`} title="Voice input">
              {isRecording ? <MicOff className="w-5 h-5 animate-pulse" /> : <Mic className="w-5 h-5" />}
            </button>
            
            <button id="aura-send-btn" onClick={handleSend} disabled={isLoading || (!inputText.trim() && !selectedImage)} className="p-2 bg-primary text-primary-foreground rounded-full shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
              <Send className="w-4 h-4 ml-0.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
