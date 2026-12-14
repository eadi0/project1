import * as React from "react";
import { hrefToHash } from "../router";

type Props = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; prefetch?: boolean; scroll?: boolean };

const Link = React.forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, scroll: _s, ...rest }, ref) {
  void _p;
  void _s;
  return <a ref={ref} href={hrefToHash(href)} {...rest} />;
});

export default Link;
