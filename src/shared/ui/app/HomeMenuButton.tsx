import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "../button";
import { useAppChrome } from "./AppChrome";

export function HomeMenuButton() {
  const { t } = useTranslation("home");
  const { homeMenu } = useAppChrome();
  return !homeMenu ? null : "to" in homeMenu
    ? <Button variant="outline" asChild className="min-h-11"><Link to={homeMenu.to}>{t("home:viewMenu")}<ArrowRight aria-hidden="true" /></Link></Button>
    : <Button variant="outline" className="min-h-11" onClick={(event) => homeMenu.open(event.currentTarget)}>{t("home:viewMenu")}<ArrowRight aria-hidden="true" /></Button>;
}
