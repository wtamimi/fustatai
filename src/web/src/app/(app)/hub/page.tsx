'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useApps } from '@/hub/hooks/use-apps';
import { AppsGrid } from '@/hub/apps/AppsGrid';
import { LoadingSkeleton } from '@/hub/apps/LoadingSkeleton';
import { ErrorState } from '@/hub/apps/ErrorState';
import { Button } from '@/hub/ui/button';

export default function HubPage() {
  const { apps, loading, error, refetch } = useApps();
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = useMemo(() => {
    if (apps.length === 0) return [];
    return ['All', ...Array.from(new Set(apps.map((app) => app.app_type)))];
  }, [apps]);

  const filteredApps = useMemo(
    () => (selectedCategory === 'All' ? apps : apps.filter((app) => app.app_type === selectedCategory)),
    [apps, selectedCategory],
  );

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">Agent Hub</h1>
        <p className="text-muted-foreground">Pick an agent to start a conversation. Your past chats are in each agent&apos;s history.</p>
      </div>

      {categories.length > 2 && (
        <div className="mb-8 flex flex-wrap gap-2">
          {categories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? 'default' : 'outline'}
              onClick={() => setSelectedCategory(category)}
              className="rounded-full"
            >
              {category}
            </Button>
          ))}
        </div>
      )}

      <div className="min-h-[400px]">
        {loading && <LoadingSkeleton />}
        {error && <ErrorState error={error} onRetry={refetch} loading={loading} />}
        {!loading && !error && apps.length === 0 && (
          <div className="rounded-lg border border-dashed p-12 text-center">
            <h2 className="mb-2 text-lg font-semibold">No agents published yet</h2>
            <p className="mb-4 text-muted-foreground">Build an agent in the Studio and turn on &quot;Publish&quot; to see it here.</p>
            <Button asChild>
              <Link href="/studio/agents">Open the Studio</Link>
            </Button>
          </div>
        )}
        {!loading && !error && apps.length > 0 && <AppsGrid apps={filteredApps} />}
      </div>
    </div>
  );
}
