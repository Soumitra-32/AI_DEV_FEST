"use client";

import Link from "next/link";
import Icon from "@/components/icons";
import { useLanguage } from "@/components/Language";
import { PageHeader } from "@/components/ui";

export default function NotFound() {
  const { tr } = useLanguage();
  return (
    <>
      <PageHeader title={tr("notFound.title")} note={tr("notFound.body")} />
      <Link href="/" className="btn btn-primary">
        {tr("notFound.home")}
        <Icon name="arrow" size={18} />
      </Link>
    </>
  );
}
