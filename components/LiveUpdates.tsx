'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Clock, CircleAlert as AlertCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Source {
  name: string;
  logo_url: string | null;
}

interface Article {
  id: string;
  title: string;
  ai_summary: string | null;
  source_url: string;
  published_at: string;
  verification_status: 'confirmed' | 'developing' | 'unverified';
  created_at: string;
  sources: Source | Source[] | null;
  category_id: string | null;
  source_id: string | null;
  approved: boolean;
}

export function LiveUpdates() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchArticles = async () => {
    try {
      const { data, error: fetchError } = await supabase
        .from('articles')
        .select(`
          id,
          title,
          ai_summary,
          source_url,
          published_at,
          verification_status,
          created_at,
          category_id,
          source_id,
          approved,
          sources (
            name,
            logo_url
          )
        `)
        .eq('approved', true)
        .in('verification_status', ['confirmed', 'developing'])
        .order('published_at', { ascending: false })
        .limit(20);

      if (fetchError) throw fetchError;

      setArticles((data as any) || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching articles:', err);
      setError('Failed to load updates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();

    const fetchInterval = setInterval(fetchArticles, 30000);

    const triggerUpdate = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/scheduled-news-update`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
            },
          }
        );
        await response.json();
      } catch (err) {
        console.error('Error triggering news update:', err);
      }
    };

    triggerUpdate();
    const updateInterval = setInterval(triggerUpdate, 600000);

    return () => {
      clearInterval(fetchInterval);
      clearInterval(updateInterval);
    };
  }, []);

  const getVerificationBadge = (status: string) => {
    switch (status) {
      case 'confirmed':
        return <Badge className="bg-green-600 hover:bg-green-700 text-white">Confirmed</Badge>;
      case 'developing':
        return <Badge className="bg-amber-600 hover:bg-amber-700 text-white">Developing</Badge>;
      case 'unverified':
        return <Badge className="bg-neutral-600 hover:bg-neutral-700 text-white">Unverified</Badge>;
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <AlertCircle className="w-6 h-6 text-blue-400" />
          Live Updates
        </h2>
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="bg-neutral-900 border-neutral-800 p-6 animate-pulse">
              <div className="h-4 bg-neutral-800 rounded w-3/4 mb-3"></div>
              <div className="h-3 bg-neutral-800 rounded w-full mb-2"></div>
              <div className="h-3 bg-neutral-800 rounded w-5/6"></div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <AlertCircle className="w-6 h-6 text-blue-400" />
          Live Updates
        </h2>
        <Card className="bg-red-950/30 border-red-800 p-6">
          <p className="text-red-400">{error}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <div className="relative">
            <AlertCircle className="w-6 h-6 text-blue-400" />
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full animate-pulse"></span>
          </div>
          Live Updates
        </h2>
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <Clock className="w-4 h-4" />
          <span>Updates every 10 minutes</span>
        </div>
      </div>

      {articles.length === 0 ? (
        <Card className="bg-neutral-900 border-neutral-800 p-8 text-center">
          <p className="text-neutral-400">No updates available yet. Check back soon.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {articles.map((article) => (
            <Card
              key={article.id}
              className="bg-neutral-900 border-neutral-800 p-6 hover:border-neutral-700 transition-all duration-200"
            >
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {article.sources && (
                      <span className="text-sm font-medium text-blue-400">
                        {Array.isArray(article.sources) ? article.sources[0]?.name : article.sources.name}
                      </span>
                    )}
                    <span className="text-neutral-600">•</span>
                    <span className="text-sm text-neutral-500">
                      {formatDistanceToNow(new Date(article.published_at), { addSuffix: true })}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2 leading-tight">
                    {article.title}
                  </h3>
                  {article.ai_summary && (
                    <p className="text-neutral-300 text-sm leading-relaxed">
                      {article.ai_summary}
                    </p>
                  )}
                </div>
                {getVerificationBadge(article.verification_status)}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-neutral-800">
                <a
                  href={article.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors"
                >
                  Read original article
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
