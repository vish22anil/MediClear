import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, BookOpen, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { SEVERITY_BADGES, SEVERITY_LABELS, termSeverity } from '@/utils/severity';

export default function KeyTermsList({ terms, alsoMentioned = [] }) {
  if (!terms?.length && !alsoMentioned.length) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-primary" />
          </div>
          Key Medical Terms Explained
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {terms?.map((item, index) => {
            const level = termSeverity(item);
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="p-4 rounded-xl bg-muted/50 border border-border/50 space-y-2"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-semibold text-foreground text-sm">
                    {item.term}
                  </span>
                  <Badge variant="outline" className={SEVERITY_BADGES[level]}>
                    {SEVERITY_LABELS[level]}
                  </Badge>
                </div>
                {item.original_context && (
                  <p className="text-xs text-muted-foreground italic">
                    "{item.original_context}"
                  </p>
                )}
                {item.name_checked && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Our second check also read this as a medicine name.
                  </p>
                )}
                {item.readable === false && (
                  <p className="flex items-start gap-2 text-sm font-medium text-yellow-700 dark:text-yellow-500">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    We could not read this clearly. Ask your pharmacist or doctor before taking it.
                  </p>
                )}
                <p className="text-sm text-foreground/80 leading-relaxed">
                  {item.simple_explanation}
                </p>
              </motion.div>
            );
          })}
          {alsoMentioned.length > 0 && (
            <p className="flex items-start gap-2 rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-yellow-600" />
              <span>
                Our second check also found <strong>{alsoMentioned.join(', ')}</strong> in this document. It is not
                explained above, so ask your pharmacist or doctor about it.
              </span>
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}