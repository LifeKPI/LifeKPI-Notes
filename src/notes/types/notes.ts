export interface Note {
  id: string
  title: string
  content: string
  description?: string
  category: string
  tags: string[]
  pinned?: boolean
  archived?: boolean
  userId?: string
  createdAt: string
  updatedAt: string
  deleted: boolean
  deletedAt?: string
}

export interface Category {
  id: string
  name: string
  icon: string
  color: string
  userId: string
  createdAt: string
  updatedAt: string
  order?: number
}

export interface Block {
  id: string
  type: "text" | "heading" | "list" | "table" | "code" | "quote" | "image"
  content: string
  order: number
  metadata?: {
    level?: number
    language?: string
    url?: string
    caption?: string
  }
}

export interface Page {
  id: string
  title: string
  parentId: string | null
  workspaceId: string
  icon?: string
  blocks: Block[]
  children: string[]
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface Workspace {
  id: string
  name: string
  description: string
  icon: string
  color: string
  pages: string[]
  createdAt: string
  updatedAt: string
}

