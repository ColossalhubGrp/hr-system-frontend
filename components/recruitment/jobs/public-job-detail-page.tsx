"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/recruitment/api-client"
import { ArrowLeft, Briefcase, CalendarDays, Loader2, MapPin } from "lucide-react"
import type { JobPosting } from "@/lib/recruitment/types"
import { extractSkillsFromDescription, splitSkills } from "@/lib/recruitment/job-content"
import { MarketingShell } from "./marketing-shell"

const containsHtml = (value: string) => /<\/?[a-z][\s\S]*>/i.test(value)

const sanitizeRichHtml = (value: string) =>
    value
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
        .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
        .replace(/\son\w+=("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        .replace(/\s(href|src)=("|')\s*javascript:[\s\S]*?\2/gi, "")

const renderRichContent = (value?: string, emptyLabel = "No description provided.") => {
    if (!value?.trim()) {
        return <p className="text-sm text-slate-500 dark:text-slate-400">{emptyLabel}</p>
    }
    const content = value.trim()
    if (containsHtml(content)) {
        return (
            <div
                className="prose prose-sm max-w-none text-slate-600 dark:prose-invert [&_a]:text-primary [&_h1]:text-slate-900 [&_h2]:text-slate-900 [&_h3]:text-slate-900 dark:[&_h1]:text-white dark:[&_h2]:text-white dark:[&_h3]:text-white"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content) }}
            />
        )
    }
    return (
        <div className="space-y-2">
            {content.split(/\n+/).map((line, index) => (
                <p className="text-sm leading-6 text-slate-600 dark:text-slate-300" key={`${line}-${index}`}>
                    {line.trim()}
                </p>
            ))}
        </div>
    )
}

const formatDate = (value?: string) => {
    if (!value) return "Not specified"
    const date = new Date(value)
    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })
}

const cardClass = "rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"

export default function PublicJobDetailPage({ jobId }: { jobId: string }) {
    const router = useRouter()
    const [job, setJob] = useState<JobPosting | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const loadJob = async () => {
            try {
                setLoading(true)
                setError(null)
                const response = await apiClient.publicGetJob(jobId)
                setJob(response)
            } catch (loadError) {
                setError(loadError instanceof Error ? loadError.message : "Failed to load job")
                setJob(null)
            } finally {
                setLoading(false)
            }
        }
        void loadJob()
    }, [jobId])

    const handleApply = () => {
        if (!job) return
        router.push(`/recruitment/candidate/jobs/${encodeURIComponent(job.name)}`)
    }

    const backLink = (
        <Link href="/recruitment/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <ArrowLeft className="h-4 w-4" />
            Back to open roles
        </Link>
    )

    if (loading) {
        return (
            <MarketingShell>
                <div className="mx-auto grid max-w-6xl place-items-center px-4 py-24">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
            </MarketingShell>
        )
    }

    if (error || !job) {
        return (
            <MarketingShell>
                <div className="mx-auto max-w-6xl space-y-5 px-4 py-14 sm:px-6 lg:px-8">
                    {backLink}
                    <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900/50 dark:bg-red-950/30">
                        <p className="text-sm text-red-800 dark:text-red-200">{error || "This role is no longer available."}</p>
                    </div>
                </div>
            </MarketingShell>
        )
    }

    const directSkills = splitSkills(job.required_skills)
    const inferredSkills = extractSkillsFromDescription(job.job_description)
    const skills = directSkills.length > 0 ? directSkills : inferredSkills

    return (
        <MarketingShell>
            <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
                {backLink}

                {/* Header */}
                <div className={cardClass}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 space-y-3">
                            <span className="inline-flex rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700 dark:bg-green-900/40 dark:text-green-300">
                                Open
                            </span>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                                {job.job_title}
                            </h1>
                            <div className="flex flex-wrap gap-4 text-sm text-slate-500 dark:text-slate-400">
                                {job.company && (
                                    <span className="inline-flex items-center gap-2">
                                        <Briefcase className="h-4 w-4" />
                                        {job.company}
                                    </span>
                                )}
                                {job.location && (
                                    <span className="inline-flex items-center gap-2">
                                        <MapPin className="h-4 w-4" />
                                        {job.location}
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-2">
                                    <CalendarDays className="h-4 w-4" />
                                    Posted {formatDate(job.posted_date)}
                                </span>
                            </div>
                        </div>
                        <button
                            onClick={handleApply}
                            className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                        >
                            Apply now
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
                    <div className={cardClass}>
                        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">About this role</h2>
                        {renderRichContent(job.job_description)}
                    </div>

                    <div className="space-y-6">
                        {skills.length > 0 && (
                            <div className={cardClass}>
                                <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Skills</h3>
                                <div className="flex flex-wrap gap-2">
                                    {skills.map((skill) => (
                                        <span
                                            key={skill}
                                            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                        >
                                            {skill}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className={cardClass}>
                            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Role snapshot</h3>
                            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                                <div>
                                    <p className="font-medium text-slate-900 dark:text-white">Experience</p>
                                    <p>{job.experience_min_years != null ? `${job.experience_min_years}+ years` : "Not specified"}</p>
                                </div>
                                <div>
                                    <p className="font-medium text-slate-900 dark:text-white">Education</p>
                                    <div className="mt-1">{renderRichContent(job.education_required, "Not specified")}</div>
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={handleApply}
                            className="w-full rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                        >
                            Apply now
                        </button>
                    </div>
                </div>
            </div>
        </MarketingShell>
    )
}
