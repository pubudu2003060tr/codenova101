import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Logo: mark and name, as in the Figma sidebar. */
@Component({
  selector: 'app-brand',
  imports: [RouterLink],
  template: `
    <a routerLink="/" class="brand" aria-label="codenova home">
      <span class="brand-mark" aria-hidden="true">cn</span>
      <span class="brand-text">
        <strong>codenova</strong>
        <small>Career intelligence</small>
      </span>
    </a>
  `,
})
export class Brand {}
