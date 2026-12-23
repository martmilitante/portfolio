"use client";
import { IDrawer } from "../interfaces";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";

const Drawer = ({ children, isOpen, setIsOpen }: IDrawer) => {
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent
        side="right"
        className="w-[min(100vw,24rem)] overflow-y-auto bg-card border-l"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("main-menu-toggle")?.focus();
        }}
      >
        <SheetHeader>
          <SheetTitle className="text-2xl font-semibold">
            Navigation
          </SheetTitle>
          <SheetDescription>Explore my portfolio sections</SheetDescription>
        </SheetHeader>
        <Separator className="my-4" />
        <div className="flex flex-col gap-2 mt-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
};

export default Drawer;
