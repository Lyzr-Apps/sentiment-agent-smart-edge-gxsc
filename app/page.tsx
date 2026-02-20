'use client'

import React, { useState, useCallback, useRef, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Label } from '@/components/ui/label'
import {
  FiHome, FiBarChart2, FiLayers, FiMenu, FiX, FiCheck, FiChevronLeft,
  FiEdit3, FiImage, FiSend, FiTrendingUp, FiTrendingDown,
  FiTwitter, FiLinkedin, FiVideo, FiLayout, FiRefreshCw, FiEye,
  FiPlusCircle, FiClock, FiHash, FiExternalLink, FiChevronRight,
  FiSearch, FiAlertCircle
} from 'react-icons/fi'

// ==================== CONSTANTS ====================

const ORCHESTRATOR_AGENT_ID = '699828b2849501fb4267fc11'
const VISUAL_AGENT_ID = '6998288bf71d44b61c7dd12f'
const PUBLISHER_AGENT_ID = '6998289dad21b9c50a06f7b7'

const AGENTS = [
  { id: ORCHESTRATOR_AGENT_ID, name: 'Sentiment Campaign Orchestrator', purpose: 'Researches sentiment and generates campaign content' },
  { id: VISUAL_AGENT_ID, name: 'Visual Content Agent', purpose: 'Generates infographic designs and visual content' },
  { id: PUBLISHER_AGENT_ID, name: 'Social Publisher Agent', purpose: 'Publishes approved posts to Twitter/X' },
]

const FOCUS_OPTIONS = ['Pain Points', 'Praise', 'Trends', 'Competitor Mentions']

// ==================== TYPES ====================

type Screen = 'dashboard' | 'review'

interface ContentItem {
  id: string
  content: string
  type: 'twitter' | 'linkedin' | 'video_script' | 'infographic_brief'
  approved: boolean
  edited: boolean
}

interface VisualItem {
  id: string
  file_url: string
  description: string
  design_notes: string
  image_prompt: string
  approved: boolean
}

interface CampaignHistory {
  id: string
  title: string
  topic: string
  date: string
  status: 'draft' | 'published'
  contentCount: number
  data?: Record<string, any>
  items?: ContentItem[]
}

interface Notification {
  id: string
  message: string
  type: 'success' | 'error' | 'info'
}

// ==================== HELPERS ====================

function parseContentItems(content: string): string[] {
  if (!content) return []
  try {
    const parsed = JSON.parse(content)
    if (Array.isArray(parsed)) return parsed.map(item => typeof item === 'string' ? item : JSON.stringify(item))
  } catch { /* not JSON */ }
  const items = content.split(/(?:\n|^)(?:\d+[\.\)]\s*|Post\s*\d+[:\s]*|Tweet\s*\d+[:\s]*)/i).filter(s => s.trim())
  if (items.length > 1) return items.map(s => s.trim())
  const blocks = content.split(/\n\n+/).filter(s => s.trim())
  if (blocks.length > 1) return blocks.map(s => s.trim())
  return [content.trim()]
}

function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-serif">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-serif">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function generateId() {
  return Math.random().toString(36).substring(2, 9)
}

// ==================== SAMPLE DATA ====================

const SAMPLE_CAMPAIGN_DATA: Record<string, any> = {
  campaign_title: 'AI-Powered Customer Service: Sentiment & Strategy Report',
  sentiment_summary: 'Overall sentiment is **moderately positive** with growing enthusiasm around AI chatbot adoption, but significant concerns remain about human touch and data privacy. Reddit communities express the most skepticism, while LinkedIn professionals show optimism about productivity gains.',
  key_themes: '1. AI chatbot adoption in customer support\n2. Privacy and data handling concerns\n3. Cost reduction vs. quality trade-off\n4. Employee displacement fears\n5. Personalization capabilities',
  emotional_drivers: '- **Frustration** with long wait times driving interest in AI solutions\n- **Anxiety** about job displacement among support staff\n- **Excitement** from tech early adopters seeing efficiency gains\n- **Distrust** of fully automated systems handling sensitive issues',
  trending_opinions: '1. "AI should assist agents, not replace them" - Most popular take across platforms\n2. "Companies using AI chatbots save 30%+ on support costs" - Gaining traction on LinkedIn\n3. "Every AI chatbot I have used has been terrible" - Viral Reddit thread with 2.3K upvotes',
  pain_points: '- Chatbots failing to understand nuanced or emotional queries\n- Lack of seamless handoff from bot to human agent\n- Generic responses that feel impersonal\n- Data privacy concerns with conversation logging\n- Integration challenges with existing CRM systems',
  praise_points: '- 24/7 availability praised by global teams\n- Instant response times for simple queries\n- Multilingual support capabilities\n- Consistent quality for FAQ-type interactions\n- Significant cost savings for high-volume support centers',
  notable_quotes: '"The best AI customer service feels invisible -- you only notice it when it fails." -- r/technology\n\n"We reduced our ticket backlog by 60% after implementing AI triage." -- LinkedIn VP of CX\n\n"I would rather wait 10 minutes for a human than spend 30 minutes arguing with a bot." -- Twitter user, 4.2K likes',
  twitter_posts: 'Post 1: Did you know AI chatbots can resolve 70% of routine support tickets instantly? The future of customer service is here -- but only when AI and humans work together. #CustomerExperience #AISupport\n\nPost 2: Your customers do not hate AI. They hate BAD AI. Invest in smart, empathetic chatbot design and watch your CSAT scores soar. #CXStrategy\n\nPost 3: Hot take: The companies winning at customer service in 2025 are not choosing between AI and humans. They are choosing both. Here is why hybrid support is the gold standard.',
  linkedin_posts: 'Post 1: The AI Customer Service Revolution: By the Numbers\n\nAfter analyzing sentiment across 50,000+ conversations, here is what we found:\n- 73% of customers prefer AI for simple queries\n- 89% want human escalation options\n- Companies with hybrid models see 42% higher CSAT\n\nThe takeaway? AI is not replacing your support team. It is supercharging them.\n\nPost 2: 3 Mistakes Companies Make When Deploying AI Customer Service\n\n1. Going fully automated too fast\n2. Not training the AI on brand voice\n3. Ignoring the handoff experience\n\nThe solution is not less AI -- it is smarter implementation.',
  video_scripts: 'Script 1: "The Human Side of AI Support" (60s)\nScene 1: Customer frustrated on hold (5s)\nScene 2: AI chatbot greeting with personalized context (10s)\nScene 3: Seamless handoff to human agent for complex issue (15s)\nScene 4: Resolution with both AI summary and human empathy (15s)\nScene 5: End card with stats and CTA (15s)',
  infographic_briefs: 'Brief 1: "AI vs Human: Customer Service Showdown"\nKey data points:\n- AI response time: 0.3 seconds vs Human: 45 seconds\n- AI accuracy for FAQs: 95% vs Complex issues: 34%\n- Customer satisfaction: Hybrid model wins at 92%\nVisual style: Split-screen comparison with amber accent highlights\n\nBrief 2: "The Customer Service Evolution Timeline"\nTimeline from phone trees to AI agents\nKey milestones: 1990 IVR, 2005 Live Chat, 2015 Basic Bots, 2024 AI Agents\nVisual style: Horizontal timeline with icons at each milestone',
  campaign_recommendations: '1. **Lead with hybrid messaging** -- Position AI as an enhancer, not a replacement\n2. **Address privacy concerns proactively** -- Create transparent data handling content\n3. **Use real metrics** -- The 60% ticket reduction stat resonates strongly\n4. **Target frustrated customers** -- Pain point content about wait times performs best\n5. **Leverage LinkedIn for B2B** -- Decision-makers are most active and receptive there',
}

const SAMPLE_CONTENT_ITEMS: ContentItem[] = [
  { id: 'tw-0', content: 'Did you know AI chatbots can resolve 70% of routine support tickets instantly? The future of customer service is here -- but only when AI and humans work together. #CustomerExperience #AISupport', type: 'twitter', approved: false, edited: false },
  { id: 'tw-1', content: 'Your customers do not hate AI. They hate BAD AI. Invest in smart, empathetic chatbot design and watch your CSAT scores soar. #CXStrategy', type: 'twitter', approved: false, edited: false },
  { id: 'tw-2', content: 'Hot take: The companies winning at customer service in 2025 are not choosing between AI and humans. They are choosing both. Here is why hybrid support is the gold standard.', type: 'twitter', approved: false, edited: false },
  { id: 'li-0', content: 'The AI Customer Service Revolution: By the Numbers\n\nAfter analyzing sentiment across 50,000+ conversations, here is what we found:\n- 73% of customers prefer AI for simple queries\n- 89% want human escalation options\n- Companies with hybrid models see 42% higher CSAT\n\nThe takeaway? AI is not replacing your support team. It is supercharging them.', type: 'linkedin', approved: false, edited: false },
  { id: 'li-1', content: '3 Mistakes Companies Make When Deploying AI Customer Service\n\n1. Going fully automated too fast\n2. Not training the AI on brand voice\n3. Ignoring the handoff experience\n\nThe solution is not less AI -- it is smarter implementation.', type: 'linkedin', approved: false, edited: false },
  { id: 'vs-0', content: '"The Human Side of AI Support" (60s)\nScene 1: Customer frustrated on hold (5s)\nScene 2: AI chatbot greeting with personalized context (10s)\nScene 3: Seamless handoff to human agent for complex issue (15s)\nScene 4: Resolution with both AI summary and human empathy (15s)\nScene 5: End card with stats and CTA (15s)', type: 'video_script', approved: false, edited: false },
  { id: 'ig-0', content: '"AI vs Human: Customer Service Showdown"\nKey data points:\n- AI response time: 0.3 seconds vs Human: 45 seconds\n- AI accuracy for FAQs: 95% vs Complex issues: 34%\n- Customer satisfaction: Hybrid model wins at 92%\nVisual style: Split-screen comparison with amber accent highlights', type: 'infographic_brief', approved: false, edited: false },
  { id: 'ig-1', content: '"The Customer Service Evolution Timeline"\nTimeline from phone trees to AI agents\nKey milestones: 1990 IVR, 2005 Live Chat, 2015 Basic Bots, 2024 AI Agents\nVisual style: Horizontal timeline with icons at each milestone', type: 'infographic_brief', approved: false, edited: false },
]

const SAMPLE_CAMPAIGNS: CampaignHistory[] = [
  { id: 'camp-sample-1', title: 'AI-Powered Customer Service: Sentiment & Strategy Report', topic: 'AI customer service chatbots', date: '2/19/2026', status: 'draft', contentCount: 8 },
  { id: 'camp-sample-2', title: 'Sustainable Fashion: Consumer Sentiment Analysis', topic: 'Sustainable fashion industry', date: '2/17/2026', status: 'published', contentCount: 12 },
  { id: 'camp-sample-3', title: 'Remote Work Tools: Market Pulse Campaign', topic: 'Remote work productivity tools', date: '2/14/2026', status: 'published', contentCount: 6 },
]

// ==================== ERROR BOUNDARY ====================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2 font-serif">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-accent text-accent-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ==================== SUB-COMPONENTS ====================

function NotificationBanner({ notification, onDismiss }: { notification: Notification | null; onDismiss: () => void }) {
  if (!notification) return null
  const bgClass = notification.type === 'success'
    ? 'bg-green-900/40 border-green-700/50 text-green-300'
    : notification.type === 'error'
    ? 'bg-red-900/40 border-red-700/50 text-red-300'
    : 'bg-amber-900/40 border-amber-700/50 text-amber-300'
  return (
    <div className={cn('fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg shadow-black/30 max-w-md', bgClass)}>
      {notification.type === 'success' ? <FiCheck className="w-4 h-4 flex-shrink-0" /> : <FiAlertCircle className="w-4 h-4 flex-shrink-0" />}
      <span className="text-sm">{notification.message}</span>
      <button onClick={onDismiss} className="ml-2 flex-shrink-0 hover:opacity-70 transition-opacity"><FiX className="w-4 h-4" /></button>
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <Card className="shadow-md shadow-black/20">
      <CardContent className="p-5 flex items-center gap-4">
        <div className="w-10 h-10 rounded-lg bg-accent/20 flex items-center justify-center text-accent-foreground">{icon}</div>
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold font-serif">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function ContentCard({ item, onToggleApprove, onEditContent }: { item: ContentItem; onToggleApprove: (id: string) => void; onEditContent: (id: string, content: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(item.content)
  const charCount = item.content.length
  const isOverLimit = item.type === 'twitter' && charCount > 280

  const iconMap: Record<string, React.ReactNode> = {
    twitter: <FiTwitter className="w-4 h-4" />,
    linkedin: <FiLinkedin className="w-4 h-4" />,
    video_script: <FiVideo className="w-4 h-4" />,
    infographic_brief: <FiLayout className="w-4 h-4" />,
  }
  const labelMap: Record<string, string> = {
    twitter: 'Twitter / X',
    linkedin: 'LinkedIn',
    video_script: 'Video Script',
    infographic_brief: 'Infographic Brief',
  }

  return (
    <Card className={cn('shadow-md shadow-black/20 transition-all duration-200', item.approved ? 'border-green-700/40 bg-green-950/10' : '')}>
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{iconMap[item.type]}</span>
            <Badge variant="secondary" className="text-xs">{labelMap[item.type]}</Badge>
            {item.edited && <Badge variant="outline" className="text-xs">Edited</Badge>}
          </div>
          <div className="flex items-center gap-3">
            {item.type === 'twitter' && (
              <span className={cn('text-xs', isOverLimit ? 'text-red-400' : 'text-muted-foreground')}>
                {charCount}/280
              </span>
            )}
            <button onClick={() => { setEditing(!editing); setEditValue(item.content) }} className="text-muted-foreground hover:text-foreground transition-colors">
              <FiEdit3 className="w-4 h-4" />
            </button>
          </div>
        </div>
        {editing ? (
          <div className="space-y-2">
            <Textarea value={editValue} onChange={(e) => setEditValue(e.target.value)} rows={5} className="bg-input text-foreground resize-none" />
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
              <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/80" onClick={() => { onEditContent(item.id, editValue); setEditing(false) }}>Save</Button>
            </div>
          </div>
        ) : (
          <div className="text-sm leading-relaxed whitespace-pre-wrap">{item.content}</div>
        )}
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{item.approved ? 'Approved' : 'Pending approval'}</span>
          <div className="flex items-center gap-2">
            <Label htmlFor={`approve-${item.id}`} className="text-xs text-muted-foreground cursor-pointer">Approve</Label>
            <Switch id={`approve-${item.id}`} checked={item.approved} onCheckedChange={() => onToggleApprove(item.id)} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function SentimentContextPanel({ data }: { data: Record<string, any> | null }) {
  if (!data) return null
  return (
    <ScrollArea className="h-full">
      <div className="space-y-5 pr-3">
        <div>
          <h3 className="font-serif font-semibold text-sm mb-2 flex items-center gap-2"><FiHash className="w-4 h-4 text-accent-foreground" /> Key Themes</h3>
          <div className="text-sm text-muted-foreground">{renderMarkdown(data?.key_themes ?? '')}</div>
        </div>
        <Separator />
        <div>
          <h3 className="font-serif font-semibold text-sm mb-2 flex items-center gap-2"><FiTrendingUp className="w-4 h-4 text-accent-foreground" /> Emotional Drivers</h3>
          <div className="text-sm text-muted-foreground">{renderMarkdown(data?.emotional_drivers ?? '')}</div>
        </div>
        <Separator />
        <div>
          <h3 className="font-serif font-semibold text-sm mb-2 flex items-center gap-2"><FiBarChart2 className="w-4 h-4 text-accent-foreground" /> Trending Opinions</h3>
          <div className="text-sm text-muted-foreground">{renderMarkdown(data?.trending_opinions ?? '')}</div>
        </div>
        <Separator />
        <div>
          <h3 className="font-serif font-semibold text-sm mb-2 flex items-center gap-2"><FiTrendingDown className="w-4 h-4 text-red-400" /> Pain Points</h3>
          <div className="text-sm text-muted-foreground">{renderMarkdown(data?.pain_points ?? '')}</div>
        </div>
        <Separator />
        <div>
          <h3 className="font-serif font-semibold text-sm mb-2 flex items-center gap-2"><FiTrendingUp className="w-4 h-4 text-green-400" /> Praise Points</h3>
          <div className="text-sm text-muted-foreground">{renderMarkdown(data?.praise_points ?? '')}</div>
        </div>
        <Separator />
        <div>
          <h3 className="font-serif font-semibold text-sm mb-2 flex items-center gap-2"><FiEye className="w-4 h-4 text-accent-foreground" /> Notable Quotes</h3>
          <div className="text-sm text-muted-foreground italic">{renderMarkdown(data?.notable_quotes ?? '')}</div>
        </div>
        <Separator />
        <div>
          <h3 className="font-serif font-semibold text-sm mb-2 flex items-center gap-2"><FiCheck className="w-4 h-4 text-accent-foreground" /> Recommendations</h3>
          <div className="text-sm text-muted-foreground">{renderMarkdown(data?.campaign_recommendations ?? '')}</div>
        </div>
      </div>
    </ScrollArea>
  )
}

function LoadingSkeletons() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="space-y-3">
            <Skeleton className="h-32 w-full rounded-lg" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  )
}

function VisualCard({ visual, onToggle }: { visual: VisualItem; onToggle: (id: string) => void }) {
  return (
    <Card className={cn('shadow-md shadow-black/20 transition-all duration-200 overflow-hidden', visual.approved ? 'border-green-700/40' : '')}>
      {visual.file_url ? (
        <div className="relative w-full aspect-video bg-muted">
          <img src={visual.file_url} alt={visual.description || 'Generated visual'} className="w-full h-full object-cover" />
        </div>
      ) : (
        <div className="w-full aspect-video bg-muted flex items-center justify-center">
          <FiImage className="w-8 h-8 text-muted-foreground" />
        </div>
      )}
      <CardContent className="p-4 space-y-3">
        {visual.description && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Description</p>
            <p className="text-sm">{visual.description}</p>
          </div>
        )}
        {visual.design_notes && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Design Notes</p>
            <p className="text-sm text-muted-foreground">{visual.design_notes}</p>
          </div>
        )}
        {visual.image_prompt && (
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Prompt Used</p>
            <p className="text-xs text-muted-foreground italic">{visual.image_prompt}</p>
          </div>
        )}
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{visual.approved ? 'Approved' : 'Pending'}</span>
          <div className="flex items-center gap-2">
            <Label htmlFor={`vis-approve-${visual.id}`} className="text-xs cursor-pointer">Approve</Label>
            <Switch id={`vis-approve-${visual.id}`} checked={visual.approved} onCheckedChange={() => onToggle(visual.id)} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <Card className="shadow-md shadow-black/20">
      <CardHeader className="pb-2 pt-4 px-5">
        <CardTitle className="text-sm font-serif">Agent Status</CardTitle>
      </CardHeader>
      <CardContent className="px-5 pb-4 space-y-2">
        {AGENTS.map(agent => (
          <div key={agent.id} className="flex items-center gap-2 text-xs">
            <div className={cn('w-2 h-2 rounded-full flex-shrink-0 transition-colors', activeAgentId === agent.id ? 'bg-amber-400 animate-pulse' : 'bg-muted-foreground/40')} />
            <span className={cn('truncate', activeAgentId === agent.id ? 'text-foreground font-medium' : 'text-muted-foreground')} title={agent.purpose}>
              {agent.name}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ==================== MAIN PAGE ====================

export default function Page() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sampleDataOn, setSampleDataOn] = useState(false)

  const [topic, setTopic] = useState('')
  const [focusAreas, setFocusAreas] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)

  const [campaignData, setCampaignData] = useState<Record<string, any> | null>(null)
  const [contentItems, setContentItems] = useState<ContentItem[]>([])

  const [isGeneratingVisuals, setIsGeneratingVisuals] = useState(false)
  const [visualGalleryOpen, setVisualGalleryOpen] = useState(false)
  const [visuals, setVisuals] = useState<VisualItem[]>([])

  const [isPublishing, setIsPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<Record<string, any> | null>(null)
  const [publishDialogOpen, setPublishDialogOpen] = useState(false)

  const [campaigns, setCampaigns] = useState<CampaignHistory[]>([])
  const [stats, setStats] = useState({ campaignsCreated: 0, postsPublished: 0, avgSentiment: 72 })

  const [notification, setNotification] = useState<Notification | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const notificationTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info') => {
    if (notificationTimer.current) clearTimeout(notificationTimer.current)
    const n: Notification = { id: generateId(), message, type }
    setNotification(n)
    notificationTimer.current = setTimeout(() => setNotification(null), 5000)
  }, [])

  const displayCampaigns = sampleDataOn && campaigns.length === 0 ? SAMPLE_CAMPAIGNS : campaigns
  const displayStats = sampleDataOn && campaigns.length === 0
    ? { campaignsCreated: 3, postsPublished: 18, avgSentiment: 78 }
    : stats

  const toggleFocus = useCallback((area: string) => {
    setFocusAreas(prev => prev.includes(area) ? prev.filter(a => a !== area) : [...prev, area])
  }, [])

  const toggleApprove = useCallback((id: string) => {
    setContentItems(prev => prev.map(item => item.id === id ? { ...item, approved: !item.approved } : item))
  }, [])

  const editContent = useCallback((id: string, content: string) => {
    setContentItems(prev => prev.map(item => item.id === id ? { ...item, content, edited: true } : item))
  }, [])

  const toggleVisualApprove = useCallback((id: string) => {
    setVisuals(prev => prev.map(v => v.id === id ? { ...v, approved: !v.approved } : v))
  }, [])

  const approvedTwitterCount = useMemo(() => contentItems.filter(i => i.type === 'twitter' && i.approved).length, [contentItems])
  const approvedLinkedInCount = useMemo(() => contentItems.filter(i => i.type === 'linkedin' && i.approved).length, [contentItems])
  const totalApproved = useMemo(() => contentItems.filter(i => i.approved).length, [contentItems])

  // ===== Generate Campaign =====
  const handleGenerateCampaign = useCallback(async () => {
    if (!topic.trim()) {
      showNotification('Please enter a topic to research.', 'error')
      return
    }
    setIsGenerating(true)
    setActiveAgentId(ORCHESTRATOR_AGENT_ID)

    const focusText = focusAreas.length > 0 ? ` Focus areas: ${focusAreas.join(', ')}.` : ''
    const message = `Research sentiment and generate marketing content for the topic: "${topic}".${focusText}`

    try {
      const result = await callAIAgent(message, ORCHESTRATOR_AGENT_ID)

      if (result.success && result.response?.result) {
        const data = result.response.result
        setCampaignData(data)

        const items: ContentItem[] = []
        parseContentItems(data?.twitter_posts ?? '').forEach((content, i) => {
          items.push({ id: `tw-${i}`, content, type: 'twitter', approved: false, edited: false })
        })
        parseContentItems(data?.linkedin_posts ?? '').forEach((content, i) => {
          items.push({ id: `li-${i}`, content, type: 'linkedin', approved: false, edited: false })
        })
        parseContentItems(data?.video_scripts ?? '').forEach((content, i) => {
          items.push({ id: `vs-${i}`, content, type: 'video_script', approved: false, edited: false })
        })
        parseContentItems(data?.infographic_briefs ?? '').forEach((content, i) => {
          items.push({ id: `ig-${i}`, content, type: 'infographic_brief', approved: false, edited: false })
        })

        setContentItems(items)

        const campaign: CampaignHistory = {
          id: `camp-${Date.now()}`,
          title: data?.campaign_title ?? `Campaign: ${topic}`,
          topic,
          date: new Date().toLocaleDateString(),
          status: 'draft',
          contentCount: items.length,
          data,
          items,
        }
        setCampaigns(prev => [campaign, ...prev])
        setStats(prev => ({ ...prev, campaignsCreated: prev.campaignsCreated + 1 }))
        setCurrentScreen('review')
        showNotification('Campaign generated successfully!', 'success')
      } else {
        showNotification(result.error ?? 'Failed to generate campaign.', 'error')
      }
    } catch {
      showNotification('An unexpected error occurred.', 'error')
    }

    setActiveAgentId(null)
    setIsGenerating(false)
  }, [topic, focusAreas, showNotification])

  // ===== Generate Visuals =====
  const handleGenerateVisuals = useCallback(async () => {
    setIsGeneratingVisuals(true)
    setActiveAgentId(VISUAL_AGENT_ID)

    const briefsText = campaignData?.infographic_briefs ?? 'Create visual social media content'
    const message = `Generate visual content based on these briefs: ${briefsText}. Campaign topic: ${campaignData?.campaign_title ?? topic}`

    try {
      const result = await callAIAgent(message, VISUAL_AGENT_ID)

      if (result.success) {
        const newVisuals: VisualItem[] = []
        const artifacts = result.module_outputs?.artifact_files
        if (Array.isArray(artifacts)) {
          artifacts.forEach((file: any, i: number) => {
            newVisuals.push({
              id: `vis-${i}`,
              file_url: file?.file_url ?? '',
              description: result.response?.result?.visual_description ?? '',
              design_notes: result.response?.result?.design_notes ?? '',
              image_prompt: result.response?.result?.image_prompt_used ?? '',
              approved: false,
            })
          })
        }

        if (newVisuals.length === 0 && result.response?.result) {
          newVisuals.push({
            id: 'vis-0',
            file_url: '',
            description: result.response.result?.visual_description ?? 'Visual content generated',
            design_notes: result.response.result?.design_notes ?? '',
            image_prompt: result.response.result?.image_prompt_used ?? '',
            approved: false,
          })
        }

        setVisuals(newVisuals)
        setVisualGalleryOpen(true)
        showNotification('Visual content generated!', 'success')
      } else {
        showNotification(result.error ?? 'Failed to generate visuals.', 'error')
      }
    } catch {
      showNotification('An unexpected error occurred generating visuals.', 'error')
    }

    setActiveAgentId(null)
    setIsGeneratingVisuals(false)
  }, [campaignData, topic, showNotification])

  // ===== Publish to Social =====
  const handlePublishToSocial = useCallback(async () => {
    const approvedTwitterPosts = contentItems.filter(item => item.type === 'twitter' && item.approved).map(item => item.content)

    if (approvedTwitterPosts.length === 0) {
      showNotification('No approved Twitter posts to publish.', 'error')
      return
    }

    setIsPublishing(true)
    setActiveAgentId(PUBLISHER_AGENT_ID)

    const message = `Publish the following approved posts to Twitter/X:\n\n${approvedTwitterPosts.map((p, i) => `Post ${i + 1}: ${p}`).join('\n\n')}`

    try {
      const result = await callAIAgent(message, PUBLISHER_AGENT_ID)

      if (result.success) {
        setPublishResult(result.response?.result ?? null)
        setStats(prev => ({ ...prev, postsPublished: prev.postsPublished + approvedTwitterPosts.length }))
        setCampaigns(prev => prev.map((c, i) => i === 0 ? { ...c, status: 'published' as const } : c))
        setPublishDialogOpen(true)
        showNotification(`${approvedTwitterPosts.length} post(s) published to Twitter!`, 'success')
      } else {
        showNotification(result.error ?? 'Failed to publish posts.', 'error')
      }
    } catch {
      showNotification('An unexpected error occurred publishing.', 'error')
    }

    setActiveAgentId(null)
    setIsPublishing(false)
  }, [contentItems, showNotification])

  const handleViewCampaign = useCallback((campaign: CampaignHistory) => {
    if (campaign.data) {
      setCampaignData(campaign.data)
      setContentItems(campaign.items ?? [])
      setCurrentScreen('review')
    }
  }, [])

  const handleLoadSampleReview = useCallback(() => {
    setCampaignData(SAMPLE_CAMPAIGN_DATA)
    setContentItems(SAMPLE_CONTENT_ITEMS.map(i => ({ ...i })))
    setCurrentScreen('review')
  }, [])

  const navItems = [
    { id: 'dashboard' as Screen, icon: <FiHome className="w-5 h-5" />, label: 'Dashboard' },
    { id: 'review' as Screen, icon: <FiLayers className="w-5 h-5" />, label: 'Campaigns' },
    { id: 'analytics' as const, icon: <FiBarChart2 className="w-5 h-5" />, label: 'Analytics' },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        <NotificationBanner notification={notification} onDismiss={() => setNotification(null)} />

        {/* ==================== SIDEBAR ==================== */}
        <aside className={cn('flex flex-col bg-card border-r border-border transition-all duration-300 flex-shrink-0', sidebarCollapsed ? 'w-16' : 'w-56')}>
          <div className="p-4 flex items-center justify-between border-b border-border">
            {!sidebarCollapsed && (
              <h1 className="font-serif text-lg font-bold tracking-tight">SentinelPost</h1>
            )}
            <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} className="text-muted-foreground hover:text-foreground transition-colors p-1">
              {sidebarCollapsed ? <FiChevronRight className="w-5 h-5" /> : <FiMenu className="w-5 h-5" />}
            </button>
          </div>

          <nav className="flex-1 p-2 space-y-1">
            {navItems.map(item => (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'dashboard') {
                    setCurrentScreen('dashboard')
                  } else if (item.id === 'review' && campaignData) {
                    setCurrentScreen('review')
                  } else if (item.id === 'review' && !campaignData) {
                    setCurrentScreen('dashboard')
                  }
                }}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200',
                  currentScreen === item.id
                    ? 'bg-accent/20 text-accent-foreground font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                )}
              >
                {item.icon}
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            ))}
          </nav>

          <div className={cn('p-2 border-t border-border', sidebarCollapsed ? 'hidden' : '')}>
            <AgentStatusPanel activeAgentId={activeAgentId} />
          </div>

          <div className={cn('p-3 border-t border-border', sidebarCollapsed ? 'px-2' : '')}>
            <div className="flex items-center gap-2">
              <Switch id="sample-toggle" checked={sampleDataOn} onCheckedChange={(checked) => setSampleDataOn(checked)} />
              {!sidebarCollapsed && <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>}
            </div>
          </div>
        </aside>

        {/* ==================== MAIN CONTENT ==================== */}
        <main className="flex-1 overflow-y-auto">
          <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-xl font-bold">
                {currentScreen === 'dashboard' ? 'Dashboard' : (campaignData?.campaign_title ?? 'Campaign Review')}
              </h2>
              {isGenerating && <Badge variant="secondary" className="animate-pulse">Generating...</Badge>}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <div className={cn('w-2 h-2 rounded-full', activeAgentId ? 'bg-amber-400 animate-pulse' : 'bg-green-500')} />
                <span className="text-xs text-muted-foreground">{activeAgentId ? 'Processing' : 'Ready'}</span>
              </div>
            </div>
          </header>

          {/* ==================== DASHBOARD SCREEN ==================== */}
          {currentScreen === 'dashboard' && (
            <div className="p-6 space-y-6 max-w-6xl mx-auto">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatCard icon={<FiLayers className="w-5 h-5" />} label="Campaigns Created" value={displayStats.campaignsCreated} />
                <StatCard icon={<FiSend className="w-5 h-5" />} label="Posts Published" value={displayStats.postsPublished} />
                <StatCard icon={<FiTrendingUp className="w-5 h-5" />} label="Avg Sentiment" value={`${displayStats.avgSentiment}%`} />
              </div>

              <Card className="shadow-md shadow-black/20">
                <CardHeader>
                  <CardTitle className="font-serif text-xl flex items-center gap-2">
                    <FiPlusCircle className="w-5 h-5 text-accent-foreground" />
                    Generate Campaign
                  </CardTitle>
                  <CardDescription>
                    Enter an industry or topic to research sentiment across Reddit, Twitter, LinkedIn, and forums. The orchestrator will analyze sentiment and generate ready-to-publish content.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="topic-input" className="text-sm mb-1.5 block">Topic / Industry</Label>
                    <Input
                      id="topic-input"
                      placeholder="Enter industry or topic... e.g. AI customer service chatbots"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="bg-input"
                      onKeyDown={(e) => { if (e.key === 'Enter') handleGenerateCampaign() }}
                    />
                  </div>
                  <div>
                    <Label className="text-sm mb-2 block">Focus Areas (optional)</Label>
                    <div className="flex flex-wrap gap-2">
                      {FOCUS_OPTIONS.map(area => (
                        <button
                          key={area}
                          onClick={() => toggleFocus(area)}
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-sm border transition-all duration-200',
                            focusAreas.includes(area)
                              ? 'bg-accent text-accent-foreground border-accent'
                              : 'bg-secondary text-secondary-foreground border-border hover:border-accent/50'
                          )}
                        >
                          {area}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button
                    onClick={handleGenerateCampaign}
                    disabled={isGenerating || !topic.trim()}
                    className="bg-accent text-accent-foreground hover:bg-accent/80 transition-all duration-200"
                  >
                    {isGenerating ? (
                      <>
                        <FiRefreshCw className="w-4 h-4 mr-2 animate-spin" />
                        Generating Campaign...
                      </>
                    ) : (
                      <>
                        <FiSearch className="w-4 h-4 mr-2" />
                        Generate Campaign
                      </>
                    )}
                  </Button>
                </CardFooter>
              </Card>

              {isGenerating && (
                <Card className="shadow-md shadow-black/20">
                  <CardContent className="p-6">
                    <div className="mb-4 flex items-center gap-2">
                      <FiRefreshCw className="w-4 h-4 animate-spin text-accent-foreground" />
                      <span className="text-sm font-medium font-serif">Orchestrating sentiment research and content generation...</span>
                    </div>
                    <LoadingSkeletons />
                  </CardContent>
                </Card>
              )}

              <div>
                <h3 className="font-serif text-lg font-semibold mb-3">Campaign History</h3>
                {displayCampaigns.length === 0 ? (
                  <Card className="shadow-md shadow-black/20">
                    <CardContent className="p-8 text-center">
                      <FiLayers className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                      <p className="text-muted-foreground text-sm">No campaigns yet. Generate your first campaign above.</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {displayCampaigns.map(campaign => (
                      <Card
                        key={campaign.id}
                        className="shadow-md shadow-black/20 hover:shadow-lg hover:shadow-black/30 transition-all duration-200 cursor-pointer group"
                        onClick={() => {
                          if (campaign.data) {
                            handleViewCampaign(campaign)
                          } else if (sampleDataOn) {
                            handleLoadSampleReview()
                          }
                        }}
                      >
                        <CardContent className="p-5 flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-1">
                              <h4 className="font-serif font-medium truncate">{campaign.title}</h4>
                              <Badge variant={campaign.status === 'published' ? 'default' : 'secondary'} className={cn('text-xs flex-shrink-0', campaign.status === 'published' ? 'bg-green-800/50 text-green-300' : '')}>
                                {campaign.status === 'published' ? 'Published' : 'Draft'}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1"><FiClock className="w-3 h-3" /> {campaign.date}</span>
                              <span className="flex items-center gap-1"><FiLayers className="w-3 h-3" /> {campaign.contentCount} items</span>
                            </div>
                          </div>
                          <FiChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0" />
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== REVIEW SCREEN ==================== */}
          {currentScreen === 'review' && (
            <div className="flex flex-col h-[calc(100vh-57px)]">
              {campaignData && (
                <div className="px-6 pt-4 pb-2 border-b border-border">
                  <h3 className="font-serif text-sm text-muted-foreground mb-1">Sentiment Summary</h3>
                  <div className="text-sm">{renderMarkdown(campaignData?.sentiment_summary ?? '')}</div>
                </div>
              )}

              <div className="flex-1 flex overflow-hidden">
                {/* Left column - Content Tabs (60%) */}
                <div className="w-3/5 border-r border-border flex flex-col">
                  <Tabs defaultValue="text-posts" className="flex-1 flex flex-col">
                    <div className="px-4 pt-2 border-b border-border">
                      <TabsList className="bg-secondary">
                        <TabsTrigger value="text-posts" className="text-xs gap-1.5">
                          <FiTwitter className="w-3.5 h-3.5" /> Text Posts
                        </TabsTrigger>
                        <TabsTrigger value="video-scripts" className="text-xs gap-1.5">
                          <FiVideo className="w-3.5 h-3.5" /> Video Scripts
                        </TabsTrigger>
                        <TabsTrigger value="infographic-briefs" className="text-xs gap-1.5">
                          <FiLayout className="w-3.5 h-3.5" /> Infographics
                        </TabsTrigger>
                      </TabsList>
                    </div>

                    <TabsContent value="text-posts" className="flex-1 overflow-hidden m-0">
                      <ScrollArea className="h-full">
                        <div className="p-4 space-y-4">
                          <div>
                            <div className="flex items-center gap-2 mb-3">
                              <FiTwitter className="w-4 h-4 text-blue-400" />
                              <h4 className="font-serif font-semibold text-sm">Twitter / X Posts</h4>
                              {approvedTwitterCount > 0 && (
                                <Badge variant="secondary" className="text-xs">{approvedTwitterCount} approved</Badge>
                              )}
                            </div>
                            <div className="space-y-3">
                              {contentItems.filter(i => i.type === 'twitter').length === 0 ? (
                                <p className="text-sm text-muted-foreground italic">No Twitter posts generated.</p>
                              ) : (
                                contentItems.filter(i => i.type === 'twitter').map(item => (
                                  <ContentCard key={item.id} item={item} onToggleApprove={toggleApprove} onEditContent={editContent} />
                                ))
                              )}
                            </div>
                          </div>

                          <Separator className="my-4" />

                          <div>
                            <div className="flex items-center gap-2 mb-3">
                              <FiLinkedin className="w-4 h-4 text-blue-500" />
                              <h4 className="font-serif font-semibold text-sm">LinkedIn Posts</h4>
                              {approvedLinkedInCount > 0 && (
                                <Badge variant="secondary" className="text-xs">{approvedLinkedInCount} approved</Badge>
                              )}
                            </div>
                            <div className="space-y-3">
                              {contentItems.filter(i => i.type === 'linkedin').length === 0 ? (
                                <p className="text-sm text-muted-foreground italic">No LinkedIn posts generated.</p>
                              ) : (
                                contentItems.filter(i => i.type === 'linkedin').map(item => (
                                  <ContentCard key={item.id} item={item} onToggleApprove={toggleApprove} onEditContent={editContent} />
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </ScrollArea>
                    </TabsContent>

                    <TabsContent value="video-scripts" className="flex-1 overflow-hidden m-0">
                      <ScrollArea className="h-full">
                        <div className="p-4 space-y-3">
                          <div className="flex items-center gap-2 mb-3">
                            <FiVideo className="w-4 h-4 text-accent-foreground" />
                            <h4 className="font-serif font-semibold text-sm">Video Scripts</h4>
                          </div>
                          {contentItems.filter(i => i.type === 'video_script').length === 0 ? (
                            <p className="text-sm text-muted-foreground italic">No video scripts generated.</p>
                          ) : (
                            contentItems.filter(i => i.type === 'video_script').map(item => (
                              <ContentCard key={item.id} item={item} onToggleApprove={toggleApprove} onEditContent={editContent} />
                            ))
                          )}
                        </div>
                      </ScrollArea>
                    </TabsContent>

                    <TabsContent value="infographic-briefs" className="flex-1 overflow-hidden m-0">
                      <ScrollArea className="h-full">
                        <div className="p-4 space-y-3">
                          <div className="flex items-center gap-2 mb-3">
                            <FiLayout className="w-4 h-4 text-accent-foreground" />
                            <h4 className="font-serif font-semibold text-sm">Infographic Briefs</h4>
                          </div>
                          {contentItems.filter(i => i.type === 'infographic_brief').length === 0 ? (
                            <p className="text-sm text-muted-foreground italic">No infographic briefs generated.</p>
                          ) : (
                            contentItems.filter(i => i.type === 'infographic_brief').map(item => (
                              <ContentCard key={item.id} item={item} onToggleApprove={toggleApprove} onEditContent={editContent} />
                            ))
                          )}
                        </div>
                      </ScrollArea>
                    </TabsContent>
                  </Tabs>
                </div>

                {/* Right column - Sentiment Context (40%) */}
                <div className="w-2/5 flex flex-col overflow-hidden">
                  <div className="px-4 pt-4 pb-2 border-b border-border">
                    <h3 className="font-serif font-semibold text-sm flex items-center gap-2">
                      <FiBarChart2 className="w-4 h-4 text-accent-foreground" />
                      Sentiment Context
                    </h3>
                  </div>
                  <div className="flex-1 overflow-hidden p-4">
                    <SentimentContextPanel data={campaignData} />
                  </div>
                </div>
              </div>

              {/* Bottom sticky action bar */}
              <div className="border-t border-border bg-card px-6 py-3 flex items-center justify-between flex-shrink-0">
                <Button variant="ghost" onClick={() => setCurrentScreen('dashboard')} className="gap-2">
                  <FiChevronLeft className="w-4 h-4" />
                  Back to Dashboard
                </Button>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{totalApproved} item(s) approved</span>
                  {approvedTwitterCount > 0 && <Badge variant="secondary" className="text-xs">{approvedTwitterCount} tweets</Badge>}
                </div>

                <div className="flex items-center gap-3">
                  <Button variant="secondary" onClick={handleGenerateVisuals} disabled={isGeneratingVisuals} className="gap-2">
                    {isGeneratingVisuals ? (
                      <><FiRefreshCw className="w-4 h-4 animate-spin" /> Generating...</>
                    ) : (
                      <><FiImage className="w-4 h-4" /> Generate Visuals</>
                    )}
                  </Button>
                  <Button onClick={handlePublishToSocial} disabled={isPublishing || approvedTwitterCount === 0} className="gap-2 bg-accent text-accent-foreground hover:bg-accent/80">
                    {isPublishing ? (
                      <><FiRefreshCw className="w-4 h-4 animate-spin" /> Publishing...</>
                    ) : (
                      <><FiSend className="w-4 h-4" /> Publish to Twitter</>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* ==================== VISUAL GALLERY DIALOG ==================== */}
        <Dialog open={visualGalleryOpen} onOpenChange={setVisualGalleryOpen}>
          <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle className="font-serif flex items-center gap-2">
                <FiImage className="w-5 h-5 text-accent-foreground" />
                Visual Content Gallery
              </DialogTitle>
              <DialogDescription>
                Review and approve generated visual content for your campaign.
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-1">
                {visuals.length === 0 ? (
                  <div className="col-span-2 text-center py-12">
                    <FiImage className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">No visuals generated yet.</p>
                  </div>
                ) : (
                  visuals.map(visual => (
                    <VisualCard key={visual.id} visual={visual} onToggle={toggleVisualApprove} />
                  ))
                )}
              </div>
            </ScrollArea>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setVisualGalleryOpen(false)}>Close Gallery</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ==================== PUBLISH RESULT DIALOG ==================== */}
        <Dialog open={publishDialogOpen} onOpenChange={setPublishDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="font-serif flex items-center gap-2">
                <FiCheck className="w-5 h-5 text-green-400" />
                Publication Results
              </DialogTitle>
              <DialogDescription>
                Results from publishing to Twitter/X.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {publishResult ? (
                <>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Status</p>
                    <p className="text-sm font-medium">{publishResult?.publish_status ?? 'Unknown'}</p>
                  </div>
                  {(publishResult?.post_url ?? '') !== '' && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Post URL</p>
                      <a href={publishResult?.post_url ?? '#'} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-400 hover:underline flex items-center gap-1">
                        {publishResult?.post_url ?? ''} <FiExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                  {(publishResult?.post_details ?? '') !== '' && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Details</p>
                      <div className="text-sm text-muted-foreground">{renderMarkdown(publishResult?.post_details ?? '')}</div>
                    </div>
                  )}
                  {(publishResult?.errors ?? '') !== '' && (publishResult?.errors ?? '') !== 'none' && (
                    <div>
                      <p className="text-xs text-red-400 uppercase tracking-wider mb-1">Errors</p>
                      <p className="text-sm text-red-300">{publishResult?.errors ?? ''}</p>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No results available.</p>
              )}
            </div>
            <DialogFooter>
              <Button onClick={() => setPublishDialogOpen(false)} className="bg-accent text-accent-foreground hover:bg-accent/80">Done</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  )
}
