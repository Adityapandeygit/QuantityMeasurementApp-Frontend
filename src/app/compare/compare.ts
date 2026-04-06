import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api';
import { UNITS } from '../models';

@Component({
  selector: 'app-compare',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-header">
      <h2>Compare Quantities</h2>
      <p>// POST /api/measurements/compare</p>
    </div>
    <div class="card">
      <div class="card-title">Select Category <span class="badge badge-post">POST</span></div>
      <div class="form-group" style="margin-bottom:16px">
        <label>Category</label>
        <select [(ngModel)]="category" (change)="onCatChange()">
          <option value="length">Length</option>
          <option value="weight">Weight</option>
          <option value="volume">Volume</option>
          <option value="temperature">Temperature</option>
        </select>
      </div>
      <div class="quantity-builder" style="margin-bottom:12px">
        <label>First Quantity</label>
        <div class="quantity-row">
          <input type="number" [(ngModel)]="val1" placeholder="Value" />
          <select [(ngModel)]="unit1">
            <option *ngFor="let u of units" [value]="u">{{ u }}</option>
          </select>
        </div>
      </div>
      <div class="divider-label">VS</div>
      <div class="quantity-builder">
        <label>Second Quantity</label>
        <div class="quantity-row">
          <input type="number" [(ngModel)]="val2" placeholder="Value" />
          <select [(ngModel)]="unit2">
            <option *ngFor="let u of units" [value]="u">{{ u }}</option>
          </select>
        </div>
      </div>
      <button class="btn btn-primary btn-full" (click)="doCompare()">Compare →</button>
      <div *ngIf="loading" class="result-box info show"><span class="spinner"></span> Processing...</div>
      <div *ngIf="resultText && !loading" class="result-box show" [class.success]="isEqual" [class.info]="!isEqual">
        <div class="result-label">Are they equal?</div>
        <div class="result-value">{{ resultText }}</div>
        <div class="result-meta">{{ val1 }} {{ unit1 }} vs {{ val2 }} {{ unit2 }}</div>
      </div>
      <div *ngIf="error && !loading" class="result-box error show">
        <div class="result-label">Error</div>
        <div class="result-value" style="font-size:14px">{{ error }}</div>
      </div>
    </div>
  `
})
export class CompareComponent implements OnInit {
  category = 'length';
  val1: number | null = null; unit1 = '';
  val2: number | null = null; unit2 = '';
  units: string[] = [];
  resultText = ''; isEqual = false; error = ''; loading = false;

  constructor(private api: ApiService) {}
  ngOnInit() { this.onCatChange(); }

  onCatChange() {
    this.units = UNITS[this.category]?.units || [];
    this.unit1 = this.units[0] || '';
    this.unit2 = this.units[0] || '';
  }

  doCompare() {
    this.resultText = ''; this.error = '';
    if (this.val1 === null || this.val2 === null) { return; }
    this.loading = true;
    const mType = UNITS[this.category]?.type || 'LengthUnit';
    this.api.post<any>('/api/measurements/compare', {
      thisQuantity: { value: parseFloat(String(this.val1)), unit: this.unit1, measurementType: mType },
      thatQuantity: { value: parseFloat(String(this.val2)), unit: this.unit2, measurementType: mType }
    }).subscribe({
      next: (data) => {
        this.loading = false;
        this.isEqual = data.resultString === 'Equal' || data.result === true || data.equal === true;
        this.resultText = this.isEqual ? '✓ Equal' : '✗ Not Equal';
      },
      error: (e) => { this.loading = false; this.error = e.message; }
    });
  }
}
