"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { apiClient } from "@/lib/recruitment/api-client"
import { ArrowLeft, Briefcase, CalendarDays, CheckCircle2, Loader2, MapPin, Upload, X } from "lucide-react"
import { toast } from "@/components/ui/sonner"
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
        return <p className="text-sm text-slate-500">{emptyLabel}</p>
    }
    const content = value.trim()
    if (containsHtml(content)) {
        return (
            <div
                className="prose prose-sm max-w-none text-slate-600 [&_a]:text-primary [&_h1]:text-slate-900 [&_h2]:text-slate-900 [&_h3]:text-slate-900"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content) }}
            />
        )
    }
    return (
        <div className="space-y-2">
            {content.split(/\n+/).map((line, index) => (
                <p className="text-sm leading-6 text-slate-600" key={`${line}-${index}`}>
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

const cardClass = "rounded-xl border border-slate-200 bg-white p-6"

const normalizedNote = (value: string) =>
    value.trim() ? JSON.stringify({ proposal: value.trim() }) : undefined

const applyInputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"

// Read a File into a bare base64 string (no data: prefix) for the guest apply endpoint.
const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
            const result = reader.result
            if (typeof result !== "string") {
                reject(new Error("Could not read the attached file"))
                return
            }
            const comma = result.indexOf(",")
            resolve(comma >= 0 ? result.slice(comma + 1) : result)
        }
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the attached file"))
        reader.readAsDataURL(file)
    })

export default function PublicJobDetailPage({ jobId }: { jobId: string }) {
    const [job, setJob] = useState<JobPosting | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const [applyOpen, setApplyOpen] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [phone, setPhone] = useState("")
    const [note, setNote] = useState("")
    const [cvFile, setCvFile] = useState<File | null>(null)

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

    // Lock body scroll + allow Escape to close while the apply panel is open.
    useEffect(() => {
        if (!applyOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !submitting) setApplyOpen(false)
        }
        window.addEventListener("keydown", onKey)
        const previous = document.body.style.overflow
        document.body.style.overflow = "hidden"
        return () => {
            window.removeEventListener("keydown", onKey)
            document.body.style.overflow = previous
        }
    }, [applyOpen, submitting])

    const openApply = () => {
        setSubmitted(false)
        setApplyOpen(true)
    }

    const handleSubmit = async () => {
        if (!job) return

        const normalizedName = name.trim()
        const normalizedEmail = email.trim().toLowerCase()
        const normalizedPhone = phone.trim()

        if (!normalizedName) return toast.error("Please enter your full name")
        if (!normalizedEmail) return toast.error("Please enter your email address")
        if (!normalizedPhone) return toast.error("Please enter your phone number")
        if (!cvFile) return toast.error("Please attach your CV")
        if (cvFile.size > 10 * 1024 * 1024) return toast.error("Please attach a CV smaller than 10MB")

        setSubmitting(true)
        try {
            // Send the CV inline as base64 — the guest apply endpoint saves it
            // itself, so no authenticated file-upload call is needed.
            const cvBase64 = await fileToBase64(cvFile)
            const detailsJson = normalizedNote(note)

            const response = await apiClient.publicCandidateApply({
                jobPosting: job.name,
                candidateEmail: normalizedEmail,
                candidateName: normalizedName,
                phone: normalizedPhone,
                cvFileName: cvFile.name,
                cvFileDataBase64: cvBase64,
                detailsJson,
            })

            if (!response?.success) {
                throw new Error(response?.error || "We couldn't submit your application")
            }

            setSubmitted(true)
            if (response.duplicate) {
                toast.success("You've already applied for this role with that email")
            } else {
                toast.success("Application submitted")
            }
        } catch (submitError) {
            toast.error(submitError instanceof Error ? submitError.message : "We couldn't submit your application")
        } finally {
            setSubmitting(false)
        }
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
                <div className="mx-auto grid max-w-[1400px] place-items-center px-4 py-24">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
            </MarketingShell>
        )
    }

    if (error || !job) {
        return (
            <MarketingShell>
                <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-14 sm:px-6 lg:px-8">
                    {backLink}
                    <div className="rounded-xl border border-red-200 bg-red-50 p-6">
                        <p className="text-sm text-red-800">{error || "This role is no longer available."}</p>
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
            <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-10 sm:px-6 lg:px-8">
                {backLink}

                {/* Header */}
                <div className={cardClass}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 space-y-3">
                            <span className="inline-flex rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700">
                                Open
                            </span>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                {job.job_title}
                            </h1>
                            <div className="flex flex-wrap gap-4 text-sm text-slate-500">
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
                            onClick={openApply}
                            className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                        >
                            Apply now
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
                    <div className={cardClass}>
                        <h2 className="mb-4 text-lg font-semibold text-slate-900">About this role</h2>
                        {renderRichContent(job.job_description)}
                    </div>

                    <div className="space-y-6">
                        {skills.length > 0 && (
                            <div className={cardClass}>
                                <h3 className="mb-3 text-sm font-semibold text-slate-900">Skills</h3>
                                <div className="flex flex-wrap gap-2">
                                    {skills.map((skill) => (
                                        <span
                                            key={skill}
                                            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600"
                                        >
                                            {skill}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className={cardClass}>
                            <h3 className="mb-3 text-sm font-semibold text-slate-900">Role snapshot</h3>
                            <div className="space-y-3 text-sm text-slate-600">
                                <div>
                                    <p className="font-medium text-slate-900">Experience</p>
                                    <p>{job.experience_min_years != null ? `${job.experience_min_years}+ years` : "Not specified"}</p>
                                </div>
                                <div>
                                    <p className="font-medium text-slate-900">Education</p>
                                    <div className="mt-1">{renderRichContent(job.education_required, "Not specified")}</div>
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={openApply}
                            className="w-full rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                        >
                            Apply now
                        </button>
                    </div>
                </div>
            </div>

            {applyOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4 [color-scheme:light]"
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Apply for ${job.job_title}`}
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !submitting) setApplyOpen(false)
                    }}
                >
                    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
                        {submitted ? (
                            <div className="p-8 text-center">
                                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
                                    <CheckCircle2 className="h-6 w-6 text-green-700" />
                                </div>
                                <h2 className="mt-4 text-lg font-semibold text-slate-900">Application received</h2>
                                <p className="mt-2 text-sm leading-6 text-slate-600">
                                    Thanks, {name.trim() || "there"}. Your application for <span className="font-medium text-slate-900">{job.job_title}</span> is in. The hiring team will be in touch by email if you&rsquo;re shortlisted.
                                </p>
                                <button
                                    onClick={() => setApplyOpen(false)}
                                    className="mt-6 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                                >
                                    Done
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
                                    <div>
                                        <h2 className="text-lg font-semibold text-slate-900">Apply for this role</h2>
                                        <p className="mt-0.5 text-sm text-slate-500">{job.job_title}</p>
                                    </div>
                                    <button
                                        onClick={() => !submitting && setApplyOpen(false)}
                                        className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                        aria-label="Close"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                <div className="space-y-4 p-5">
                                    <p className="text-sm text-slate-500">
                                        No account needed &mdash; fill in your details and attach your CV.
                                    </p>

                                    <div>
                                        <label htmlFor="apply-name" className="mb-1 block text-sm font-medium text-slate-700">Full name</label>
                                        <input
                                            id="apply-name"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="e.g. Tendai Moyo"
                                            className={applyInputClass}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label htmlFor="apply-email" className="mb-1 block text-sm font-medium text-slate-700">Email</label>
                                            <input
                                                id="apply-email"
                                                type="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                placeholder="you@example.com"
                                                className={applyInputClass}
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="apply-phone" className="mb-1 block text-sm font-medium text-slate-700">Phone</label>
                                            <input
                                                id="apply-phone"
                                                value={phone}
                                                onChange={(e) => setPhone(e.target.value)}
                                                placeholder="+263 …"
                                                className={applyInputClass}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-sm font-medium text-slate-700">CV / Résumé</label>
                                        <label htmlFor="apply-cv" className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 transition-colors hover:border-primary/50 hover:bg-slate-50">
                                            <Upload className="h-4 w-4 shrink-0 text-slate-400" />
                                            <span className="min-w-0 truncate">
                                                {cvFile ? cvFile.name : "Attach your CV (PDF or Word)"}
                                            </span>
                                        </label>
                                        <input
                                            id="apply-cv"
                                            type="file"
                                            accept=".pdf,.doc,.docx"
                                            className="sr-only"
                                            onChange={(e) => setCvFile(e.target.files?.[0] ?? null)}
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor="apply-note" className="mb-1 block text-sm font-medium text-slate-700">
                                            Cover note <span className="font-normal text-slate-400">(optional)</span>
                                        </label>
                                        <textarea
                                            id="apply-note"
                                            value={note}
                                            onChange={(e) => setNote(e.target.value)}
                                            rows={3}
                                            placeholder="A few lines on why you're a good fit."
                                            className={`${applyInputClass} resize-none`}
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-3 border-t border-slate-200 p-5">
                                    <button
                                        onClick={() => !submitting && setApplyOpen(false)}
                                        className="rounded-md px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleSubmit}
                                        disabled={submitting}
                                        className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                        {submitting ? "Submitting…" : "Submit application"}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </MarketingShell>
    )
}
