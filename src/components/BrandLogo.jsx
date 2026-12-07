function BurgerBrandIcon({ size = 32 }) {
  return <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
      {
    /* Top bun */
  }
      <path d="M5 16.8C5 10.4 10.5 6.8 18 6.8C25.5 6.8 31 10.4 31 16.8H5Z" fill="#DF6522" />
      {
    /* Sesame seeds */
  }
      <ellipse cx="13" cy="11.3" rx="1.2" ry="0.7" transform="rotate(-15 13 11.3)" fill="#FEF9C3" />
      <ellipse cx="18" cy="10" rx="1.2" ry="0.7" fill="#FEF9C3" />
      <ellipse cx="23" cy="11.3" rx="1.2" ry="0.7" transform="rotate(15 23 11.3)" fill="#FEF9C3" />
      {
    /* Melted cheese / wave */
  }
      <path
    d="M4.5 19.3C6.5 17.9 8.5 20.8 11 19.3C13.5 17.9 15.5 20.8 18 19.3C20.5 17.9 22.5 20.8 25 19.3C27.5 17.9 29.5 20.8 31.5 19.3"
    stroke="#F59E0B"
    strokeWidth="2.4"
    strokeLinecap="round"
  />
      {
    /* Grilled patty */
  }
      <rect x="4.5" y="21.3" width="27" height="4.2" rx="2.1" fill="#B84312" />
      {
    /* Bottom bun */
  }
      <path d="M6 27.3H30C30 29.2 28.4 30.8 26.5 30.8H9.5C7.6 30.8 6 29.2 6 27.3Z" fill="#DF6522" />
    </svg>;
}
function BrandLogo({ compact = false, subtitle }) {
  return <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <BurgerBrandIcon size={compact ? 30 : 34} />
      <div className="leading-tight">
        <p className={`font-display font-extrabold tracking-tight ${compact ? "text-[17px]" : "text-[19px]"}`}>
          <span className="text-[#D9621F]">BiteFlow</span>{" "}
          <span className="text-[#1E1B18]">Burgers</span>
        </p>
        {subtitle && <p className="text-[11px] text-[#786E5E] font-medium">{subtitle}</p>}
      </div>
    </div>;
}
export {
  BrandLogo,
  BurgerBrandIcon
};
