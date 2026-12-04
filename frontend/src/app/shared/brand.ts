import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Logo: mark and name, as in the Figma sidebar. */
@Component({
  selector: 'app-brand',
  imports: [RouterLink],
  template: `
    <a routerLink="/" class="brand" aria-label="Talenta home">
      <img class="brand-mark" src="images/talenta-mark.png" alt="" width="42" height="38" />
      <span class="brand-text">
        <strong>Talenta</strong>
        <small>Career intelligence</small>
      </span>
    </a>
  `,
})
export class Brand {}
