import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight, ShieldCheck, Languages, Zap, Heart } from "lucide-react";
import { motion } from "framer-motion";
import FileUploader from "../components/upload/FileUploader";
import TextInput from "../components/upload/TextInput";
import LanguageSelector from "../components/upload/LanguageSelector";
import ProcessingState from "../components/upload/ProcessingState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { analyzeReport, findNames } from '../api/mediclear';
import { addNameCheck, textsToCheck } from '../utils/nameCheck';
import { saveReport } from '../utils/reportStore';
import { prepareFile } from '../utils/prepareFile';
import { useLanguage } from '../contexts/LanguageContext';
import { useTranslation } from '../hooks/useTranslation';

export default function Home() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState("");
  const { language, setLanguage } = useLanguage();
  const { t } = useTranslation();
  
  const hasSelectedLanguage = searchParams.get('step') === 'upload';

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState(0);
  const [error, setError] = useState("");
  const [uploadMode, setUploadMode] = useState("file");

  const canSubmit =
    (uploadMode === "file" && file) ||
    (uploadMode === "text" && pastedText.trim());

  const handleAnalyze = async () => {
    setError("");
    setIsProcessing(true);
    setProcessingStep(0);

    try {
      const report = uploadMode === "file" ? await prepareFile(file) : { text: pastedText };
      setProcessingStep(1);
      let aiData = await analyzeReport({ ...report, language });
      try {
        const texts = textsToCheck(aiData, report.text);
        if (texts.length) aiData = addNameCheck(aiData, await findNames(texts));
      } catch {
        // The name check is an extra. The report is still useful without it.
      }
      const reportId = Date.now().toString();
      
      const newReport = {
        id: reportId,
        title: "Medical Report Analysis",
        language,
        created_date: new Date().toISOString(),
        ...aiData
      };

      saveReport(newReport);

      setIsProcessing(false);
      navigate(`/report/${reportId}`);

    } catch (err) {
      setError(err.message);
      setIsProcessing(false);
    }
  };

  if (isProcessing) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <ProcessingState step={processingStep} />
      </div>
    );
  }

  if (!hasSelectedLanguage) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-20 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-4xl sm:text-5xl font-bold text-foreground mb-4">
            {t('welcome')} <span className="text-primary">MediClear</span>
          </h1>
          <p className="text-lg text-muted-foreground mb-2">
            {t('select_language')}
          </p>
          <p className="text-sm text-muted-foreground mb-10">
            {t('sub_select_language')}
          </p>
        </motion.div>
        
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 max-w-4xl mx-auto"
        >
          {[
            { code: 'en', label: 'English', letter: 'A' },
            { code: 'hi', label: 'हिन्दी', letter: 'अ' },
            { code: 'te', label: 'తెలుగు', letter: 'అ' },
            { code: 'ta', label: 'தமிழ்', letter: 'அ' },
            { code: 'kn', label: 'ಕನ್ನಡ', letter: 'ಅ' },
            { code: 'ml', label: 'മലയാളം', letter: 'അ' },
            { code: 'mr', label: 'मराठी', letter: 'म' },
            { code: 'bn', label: 'বাংলা', letter: 'অ' },
            { code: 'gu', label: 'ગુજરાતી', letter: 'અ' },
            { code: 'pa', label: 'ਪੰਜਾਬੀ', letter: 'ੳ' },
          ].map(lang => (
            <button
              key={lang.code}
              onClick={() => {
                setLanguage(lang.code);
                setSearchParams({ step: 'upload' });
              }}
              className="flex flex-col items-center justify-center p-4 rounded-xl border border-border hover:border-primary hover:bg-primary/5 hover:scale-105 transition-all shadow-sm bg-card"
            >
              <span aria-hidden="true" className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary">{lang.letter}</span>
              <span className="text-base font-semibold">{lang.label}</span>
            </button>
          ))}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      <section className="py-12 sm:py-20 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-primary/10 rounded-full text-sm font-medium text-primary mb-6">
            <Heart className="w-4 h-4" />
            {t('ai_powered')}
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold text-foreground mb-4 leading-tight">
            {t('understand_reports')}
            <br />
            <span className="text-primary">{t('medical_reports')}</span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-lg mx-auto mb-10">
            {t('upload_desc')}
          </p>
        </motion.div>

        <motion.div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto mb-12">
          {[
            {
              icon: Zap,
              title: t('instant_analysis'),
              desc: t('instant_analysis_desc'),
            },
            {
              icon: Languages,
              title: t('multilingual'),
              desc: t('multilingual_desc'),
            },
            {
              icon: ShieldCheck,
              title: t('secure'),
              desc: t('secure_desc'),
            },
          ].map((f, i) => (
            <div
              key={i}
              className="flex flex-col items-center p-4 rounded-xl bg-card border shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                <f.icon className="w-5 h-5 text-primary" />
              </div>

              <span className="text-sm font-semibold text-foreground mb-1">
                {f.title}
              </span>

              <span className="text-xs text-muted-foreground">
                {f.desc}
              </span>
            </div>
          ))}
        </motion.div>
      </section>

      <motion.section className="max-w-xl mx-auto pb-20">
        <Card className="border shadow-sm">
          <CardContent className="p-6 space-y-5">
            <Tabs
              value={uploadMode}
              onValueChange={setUploadMode}
            >
              <TabsList className="w-full mb-4">
                <TabsTrigger value="file" className="flex-1 text-sm">
                  {t('upload_tab')}
                </TabsTrigger>

                <TabsTrigger value="text" className="flex-1 text-sm">
                  {t('paste_tab')}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="file">
                <FileUploader
                  file={file}
                  onFileSelect={setFile}
                  onRemove={() => setFile(null)}
                />
              </TabsContent>

              <TabsContent value="text">
                <TextInput
                  value={pastedText}
                  onChange={setPastedText}
                />
              </TabsContent>
            </Tabs>

            <LanguageSelector
              value={language}
              onChange={setLanguage}
            />

            {error && (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {error}
              </p>
            )}

            <Button
              onClick={handleAnalyze}
              disabled={!canSubmit}
              className="w-full h-12 text-base font-medium mt-2"
            >
              {t('analyze_btn')}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              Your report is sent to Google Gemini to be explained. The result is saved only in this browser.
            </p>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
}