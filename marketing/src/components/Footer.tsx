import Image from "next/image";
import Link from "next/link";
import { REPO, SETUP_GUIDE } from "@/lib/links";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__top">
        <Image
          className="footer__mark"
          src="/layer1-logo.svg"
          alt="Layer1 Touch UI"
          width={220}
          height={116}
        />
        <ul className="footer__links">
          <li>
            <a href={REPO}>GitHub</a>
          </li>
          <li>
            <Link href={SETUP_GUIDE}>Docs</Link>
          </li>
          <li>
            <Link href="/#features">Features</Link>
          </li>
          <li>
            <Link href="/#screens">Screens</Link>
          </li>
        </ul>
      </div>
      <div className="footer__fine">
        <p>
          Layer1 Touch UI is an open-source community project. It isn’t made by or affiliated with
          OctoPrint or any printer maker.
        </p>
        <p>
          Made with <span aria-label="love" role="img">❤️</span> by{" "}
          <a className="footer__author" href="https://tushgaurav.com" target="_blank" rel="noopener">
            Tushar Gaurav
          </a>
        </p>
      </div>
    </footer>
  );
}
