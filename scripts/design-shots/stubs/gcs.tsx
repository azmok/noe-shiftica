import React from "react"
export function GcsImage({ src, alt }: { src: string; alt: string }) { return <img src={src} alt={alt} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover"}} /> }
