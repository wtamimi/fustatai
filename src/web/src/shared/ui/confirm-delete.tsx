"use client"

import { ReactNode, useState } from "react"
import { toast } from "sonner"

import { apiErrorMessage } from "@/shared/api/client"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog"

interface ConfirmDeleteProps {
  /** What is about to be deleted; null closes the dialog. */
  name: string | null
  children: ReactNode
  onClose: () => void
  onDelete: () => Promise<unknown>
}

/** Asks before anything is deleted, and says why when the service refuses. */
export function ConfirmDelete({ name, children, onClose, onDelete }: ConfirmDeleteProps) {
  const [deleting, setDeleting] = useState(false)
  const run = async () => {
    setDeleting(true)
    try {
      await onDelete()
      toast.success(`Deleted ${name}`)
    } catch (error) {
      toast.error(apiErrorMessage(error, `Could not delete ${name}`), { duration: 12_000 })
    } finally {
      setDeleting(false)
      onClose()
    }
  }
  return (
    <AlertDialog open={name !== null} onOpenChange={(open) => !open && !deleting && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
          <AlertDialogDescription>{children} This can&apos;t be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={deleting} onClick={(e) => { e.preventDefault(); run() }} className="bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive/70">
            {deleting ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
